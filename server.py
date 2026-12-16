from contextlib import contextmanager
import base64
import binascii
from datetime import datetime, timedelta, timezone
import hashlib
import logging
import os
from pathlib import Path
import secrets
import sqlite3
from typing import Generator
import uuid

from fastapi import Cookie, FastAPI, HTTPException, Response
from fastapi.responses import FileResponse
from google.auth.exceptions import GoogleAuthError
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
from pydantic import BaseModel, Field
from fastapi.staticfiles import StaticFiles

app = FastAPI()
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")
DATABASE_PATH = Path(os.getenv("DATABASE_PATH", str(Path(__file__).with_name("members.sqlite3"))))
PRODUCT_IMAGE_DIRECTORY = Path(
	os.getenv("PRODUCT_IMAGE_DIRECTORY", str(Path(__file__).with_name("product_images")))
)
SESSION_COOKIE = "webui_session"
SESSION_LIFETIME = timedelta(days=7)
COOKIE_SECURE = os.getenv("APP_ENV") == "production"
SEEDED_PRODUCTS_OWNER_EMAIL = "s114321030@mail1.ncnu.edu.tw"
PRODUCT_CATEGORIES = {
	"textbooks",
	"dorm-appliances",
	"digital",
	"transportation",
	"sports",
	"other",
}
MAX_PRODUCT_IMAGE_LENGTH = 1_500_000
MAX_THUMBNAIL_IMAGE_LENGTH = 300_000
MAX_PRODUCT_IMAGE_BYTES = 1_000_000
MAX_PRODUCT_IMAGE_COUNT = 10
IMAGE_FORMATS = {
	"image/jpeg": (b"\xff\xd8\xff", ".jpg"),
	"image/png": (b"\x89PNG\r\n\x1a\n", ".png"),
	"image/webp": (b"RIFF", ".webp"),
	"image/gif": (b"GIF8", ".gif"),
}
logger = logging.getLogger(__name__)


class GoogleCredential(BaseModel):
	credential: str = Field(min_length=1, max_length=8192)


class ProductImageInput(BaseModel):
	original_image: str = Field(alias="originalImage", max_length=MAX_PRODUCT_IMAGE_LENGTH)
	thumbnail_image: str = Field(alias="thumbnailImage", max_length=MAX_THUMBNAIL_IMAGE_LENGTH)


class ProductInput(BaseModel):
	name: str = Field(min_length=1, max_length=80)
	price: int = Field(gt=0, le=99999999)
	quantity: int = Field(gt=0, le=999999)
	description: str | None = Field(default=None, max_length=2000)
	category: str = Field(min_length=1, max_length=40)
	image: str = Field(default="📦", min_length=1, max_length=MAX_PRODUCT_IMAGE_LENGTH)
	original_image: str | None = Field(
		default=None,
		alias="originalImage",
		max_length=MAX_PRODUCT_IMAGE_LENGTH,
	)
	thumbnail_image: str | None = Field(
		default=None,
		alias="thumbnailImage",
		max_length=MAX_THUMBNAIL_IMAGE_LENGTH,
	)
	images: list[ProductImageInput] | None = Field(default=None, max_length=MAX_PRODUCT_IMAGE_COUNT)


@contextmanager
def database_connection() -> Generator[sqlite3.Connection, None, None]:
	connection = sqlite3.connect(DATABASE_PATH)
	connection.row_factory = sqlite3.Row
	connection.execute("PRAGMA foreign_keys = ON")
	try:
		with connection:
			yield connection
	finally:
		connection.close()


def initialize_database() -> None:
	DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)
	with database_connection() as connection:
		connection.executescript(
			"""
			CREATE TABLE IF NOT EXISTS users (
				id INTEGER PRIMARY KEY AUTOINCREMENT,
				google_sub TEXT NOT NULL UNIQUE,
				email TEXT NOT NULL,
				name TEXT NOT NULL,
				picture TEXT,
				created_at TEXT NOT NULL
			);

			CREATE TABLE IF NOT EXISTS sessions (
				token_hash TEXT PRIMARY KEY,
				user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
				expires_at TEXT NOT NULL
			);

			CREATE TABLE IF NOT EXISTS products (
				id INTEGER PRIMARY KEY AUTOINCREMENT,
				seller_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
				name TEXT NOT NULL,
				price INTEGER NOT NULL CHECK (price > 0),
				quantity INTEGER NOT NULL CHECK (quantity > 0),
				description TEXT NOT NULL DEFAULT '',
				category TEXT NOT NULL,
				image TEXT NOT NULL,
				created_at TEXT NOT NULL,
				updated_at TEXT NOT NULL
			);

			CREATE INDEX IF NOT EXISTS products_seller_id_idx ON products(seller_id);

			CREATE TABLE IF NOT EXISTS product_images (
				id INTEGER PRIMARY KEY AUTOINCREMENT,
				product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
				position INTEGER NOT NULL CHECK (position >= 0),
				original_image_path TEXT NOT NULL,
				thumbnail_image_path TEXT NOT NULL,
				UNIQUE (product_id, position)
			);

			CREATE TABLE IF NOT EXISTS product_seed_assignments (
				user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
				seeded_at TEXT NOT NULL
			);
			"""
		)
		product_columns = {
			row["name"] for row in connection.execute("PRAGMA table_info(products)")
		}
		if "original_image_path" not in product_columns:
			connection.execute("ALTER TABLE products ADD COLUMN original_image_path TEXT")
		if "thumbnail_image_path" not in product_columns:
			connection.execute("ALTER TABLE products ADD COLUMN thumbnail_image_path TEXT")
		if "quantity" not in product_columns:
			connection.execute("ALTER TABLE products ADD COLUMN quantity INTEGER NOT NULL DEFAULT 1")


def seed_default_products(connection: sqlite3.Connection, user_id: int, email: str) -> None:
	if email.strip().lower() != SEEDED_PRODUCTS_OWNER_EMAIL:
		return

	seed_marker = connection.execute(
		"""
		INSERT OR IGNORE INTO product_seed_assignments (user_id, seeded_at)
		VALUES (?, ?)
		""",
		(user_id, datetime.now(timezone.utc).isoformat()),
	)
	if seed_marker.rowcount == 0:
		return

	products = [
		("Casual running shoes", 39, "sports", "👟", "2026-09-18"),
		("Smartphone case", 18, "digital", "📱", "2026-09-16"),
		("Hydrating skincare set", 29, "other", "🧴", "2026-09-14"),
		("Minimalist shoulder bag", 45, "other", "👜", "2026-09-12"),
		("Classic digital watch", 64, "digital", "⌚", "2026-09-10"),
		("College calculus textbook", 32, "textbooks", "📖", "2026-09-08"),
		("English writing handbook", 24, "textbooks", "📘", "2026-09-06"),
		("Compact dorm coffee maker", 55, "dorm-appliances", "☕", "2026-09-04"),
		("Portable desk fan", 22, "dorm-appliances", "🪭", "2026-09-02"),
		("Bicycle helmet", 28, "transportation", "🚲", "2026-08-30"),
		("Transit card holder", 12, "transportation", "🚌", "2026-08-28"),
		("Indoor basketball", 26, "sports", "🏀", "2026-08-26"),
		("Weekend hiking backpack", 58, "sports", "🎒", "2026-08-24"),
		("Scented study room candle", 16, "other", "🕯️", "2026-08-22"),
		("Wireless study headphones", 72, "digital", "🎧", "2026-08-20"),
	]
	for name, price, category, image, product_date in products:
		timestamp = datetime.fromisoformat(f"{product_date}T00:00:00+00:00").isoformat()
		connection.execute(
			"""
			INSERT INTO products
				(seller_id, name, price, quantity, description, category, image, created_at, updated_at)
			VALUES (?, ?, ?, ?, '', ?, ?, ?, ?)
			""",
			(user_id, name, price, 10, category, image, timestamp, timestamp),
		)


def session_token_hash(token: str) -> str:
	return hashlib.sha256(token.encode("utf-8")).hexdigest()


def get_session_user(token: str | None) -> dict[str, int | str | None] | None:
	if not token:
		return None

	now = datetime.now(timezone.utc).isoformat()
	with database_connection() as connection:
		row = connection.execute(
			"""
			SELECT users.id, users.email, users.name, users.picture
			FROM sessions
			JOIN users ON users.id = sessions.user_id
			WHERE sessions.token_hash = ? AND sessions.expires_at > ?
			""",
			(session_token_hash(token), now),
		).fetchone()

	if row is None:
		return None
	return dict(row)


def require_session_user(token: str | None) -> dict[str, int | str | None]:
	user = get_session_user(token)
	if user is None:
		raise HTTPException(status_code=401, detail="請先登入")
	return user


def decode_image_data(image_data: str) -> tuple[bytes, str, str]:
	prefix, separator, encoded_image = image_data.partition(",")
	if not separator or not encoded_image:
		raise HTTPException(status_code=422, detail="商品圖片格式無效")

	mime_type = prefix.removeprefix("data:").removesuffix(";base64")
	image_format = IMAGE_FORMATS.get(mime_type)
	if image_format is None:
		raise HTTPException(status_code=422, detail="不支援的商品圖片格式")

	try:
		image_bytes = base64.b64decode(encoded_image, validate=True)
	except (binascii.Error, ValueError) as error:
		raise HTTPException(status_code=422, detail="商品圖片資料無效") from error

	signature, extension = image_format
	if not image_bytes or len(image_bytes) > MAX_PRODUCT_IMAGE_BYTES:
		raise HTTPException(status_code=422, detail="商品圖片需小於 1 MB")
	if not image_bytes.startswith(signature):
		raise HTTPException(status_code=422, detail="商品圖片內容與格式不符")
	if mime_type == "image/webp" and image_bytes[8:12] != b"WEBP":
		raise HTTPException(status_code=422, detail="商品圖片內容與格式不符")
	return image_bytes, mime_type, extension


def validate_product_input(
	body: ProductInput,
) -> tuple[str, str, list[tuple[tuple[bytes, str, str], tuple[bytes, str, str]]] | None]:
	name = body.name.strip()
	if not name:
		raise HTTPException(status_code=422, detail="商品名稱不可空白")
	if body.category not in PRODUCT_CATEGORIES:
		raise HTTPException(status_code=422, detail="無效的商品分類")

	image = body.image.strip()
	if body.images is not None:
		if len(body.images) > MAX_PRODUCT_IMAGE_COUNT:
			raise HTTPException(status_code=422, detail="每個商品最多上傳 10 張圖片")
		images = [
			(decode_image_data(item.original_image), decode_image_data(item.thumbnail_image))
			for item in body.images
		]
		original_image_data = None
		thumbnail_image_data = None
	else:
		original_image_data = body.original_image
		thumbnail_image_data = body.thumbnail_image
		images = None
	if original_image_data is not None and thumbnail_image_data is None:
		raise HTTPException(status_code=422, detail="缺少商品縮圖")
	if thumbnail_image_data is not None and original_image_data is None:
		raise HTTPException(status_code=422, detail="缺少商品原圖")

	if image.startswith("data:") and original_image_data is None and images is None:
		original_image_data = image
		thumbnail_image_data = image
		images = None
		image = "📦"

	if image.startswith("data:"):
		raise HTTPException(status_code=422, detail="商品圖片格式無效")
	if len(image) > 16:
		raise HTTPException(status_code=422, detail="商品圖片格式無效")

	if images is None and original_image_data and thumbnail_image_data:
		images = [(
			decode_image_data(original_image_data),
			decode_image_data(thumbnail_image_data),
		)]
	return name, image, images


def save_product_images(
	images: list[tuple[tuple[bytes, str, str], tuple[bytes, str, str]]],
) -> list[tuple[str, str]]:
	PRODUCT_IMAGE_DIRECTORY.mkdir(parents=True, exist_ok=True)
	saved_images: list[tuple[str, str]] = []
	try:
		for original_image, thumbnail_image in images:
			image_id = uuid.uuid4().hex
			original_name = f"{image_id}-original{original_image[2]}"
			thumbnail_name = f"{image_id}-thumbnail{thumbnail_image[2]}"
			saved_images.append((original_name, thumbnail_name))
			(PRODUCT_IMAGE_DIRECTORY / original_name).write_bytes(original_image[0])
			(PRODUCT_IMAGE_DIRECTORY / thumbnail_name).write_bytes(thumbnail_image[0])
	except OSError:
		delete_product_images(*(name for pair in saved_images for name in pair))
		raise
	return saved_images


def delete_product_images(*image_names: str | None) -> None:
	for image_name in image_names:
		if not image_name or Path(image_name).name != image_name:
			continue
		image_path = PRODUCT_IMAGE_DIRECTORY / image_name
		try:
			image_path.unlink(missing_ok=True)
		except OSError:
			logger.exception("Failed to delete product image %s", image_path)


def product_image_path(image_name: str | None) -> Path | None:
	if not image_name or Path(image_name).name != image_name:
		return None
	image_path = PRODUCT_IMAGE_DIRECTORY / image_name
	return image_path if image_path.is_file() else None


def product_response(
	row: sqlite3.Row,
	connection: sqlite3.Connection,
) -> dict[str, int | str | None | list[dict[str, str | None]]]:
	product_id = row["id"]
	legacy_image = row["image"]
	original_image = row["original_image_path"]
	thumbnail_image = row["thumbnail_image_path"]
	image_rows = connection.execute(
		"""
		SELECT position, original_image_path, thumbnail_image_path
		FROM product_images
		WHERE product_id = ?
		ORDER BY position
		""",
		(product_id,),
	).fetchall()
	if image_rows:
		product_images = [
			{
				"originalImage": f"./api/products/{product_id}/images/{image['position']}/original",
				"thumbnailImage": f"./api/products/{product_id}/images/{image['position']}/thumbnail",
			}
			for image in image_rows
		]
	elif legacy_image.startswith("data:image/"):
		product_images = [{"originalImage": legacy_image, "thumbnailImage": legacy_image}]
	elif original_image or thumbnail_image:
		product_images = [{
			"originalImage": f"./api/products/{product_id}/images/original"
			if original_image and product_image_path(original_image) else None,
			"thumbnailImage": f"./api/products/{product_id}/images/thumbnail"
			if thumbnail_image and product_image_path(thumbnail_image) else None,
		}]
	else:
		product_images = []
	if image_rows:
		original_url = f"./api/products/{product_id}/images/original"
		thumbnail_url = f"./api/products/{product_id}/images/thumbnail"
	else:
		original_url = product_images[0]["originalImage"] if product_images else None
		thumbnail_url = product_images[0]["thumbnailImage"] if product_images else None
	return {
		"id": product_id,
		"name": row["name"],
		"sellerName": row["seller_name"],
		"price": row["price"],
		"quantity": row["quantity"],
		"description": row["description"],
		"category": row["category"],
		"image": legacy_image,
		"originalImage": original_url or legacy_image,
		"thumbnailImage": thumbnail_url or legacy_image,
		"productImages": product_images,
		"updatedAt": row["updated_at"],
	}


initialize_database()


@app.get("/api/config")
def public_config() -> dict[str, str]:
	return {"googleClientId": GOOGLE_CLIENT_ID}


@app.post("/api/auth/google")
def sign_in_with_google(body: GoogleCredential, response: Response) -> dict[str, object]:
	if not GOOGLE_CLIENT_ID:
		raise HTTPException(status_code=503, detail="Google Sign-In is not configured")

	try:
		claims = id_token.verify_oauth2_token(
			body.credential,
			google_requests.Request(),
			GOOGLE_CLIENT_ID,
		)
	except (ValueError, GoogleAuthError) as error:
		raise HTTPException(status_code=401, detail="Invalid Google ID token") from error

	google_sub = claims.get("sub")
	email = claims.get("email")
	if not google_sub or not email or claims.get("email_verified") is not True:
		raise HTTPException(status_code=401, detail="Google account email is not verified")

	now = datetime.now(timezone.utc)
	with database_connection() as connection:
		connection.execute(
			"""
			INSERT INTO users (google_sub, email, name, picture, created_at)
			VALUES (?, ?, ?, ?, ?)
			ON CONFLICT(google_sub) DO UPDATE SET
				email = excluded.email,
				name = excluded.name,
				picture = excluded.picture
			""",
			(
				google_sub,
				email,
				claims.get("name") or email,
				claims.get("picture"),
				now.isoformat(),
			),
		)
		user = connection.execute(
			"SELECT id, email, name, picture FROM users WHERE google_sub = ?",
			(google_sub,),
		).fetchone()
		seed_default_products(connection, user["id"], user["email"])

		session_token = secrets.token_urlsafe(32)
		connection.execute(
			"DELETE FROM sessions WHERE expires_at <= ?",
			(now.isoformat(),),
		)
		connection.execute(
			"INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
			(
				session_token_hash(session_token),
				user["id"],
				(now + SESSION_LIFETIME).isoformat(),
			),
		)

	response.set_cookie(
		key=SESSION_COOKIE,
		value=session_token,
		max_age=int(SESSION_LIFETIME.total_seconds()),
		httponly=True,
		secure=COOKIE_SECURE,
		samesite="lax",
		path="/",
	)
	return {"authenticated": True, "user": dict(user)}


@app.get("/api/auth/me")
def current_user(
	webui_session: str | None = Cookie(default=None, alias=SESSION_COOKIE),
) -> dict[str, object]:
	user = get_session_user(webui_session)
	if user:
		with database_connection() as connection:
			seed_default_products(connection, user["id"], str(user["email"]))
	return {"authenticated": user is not None, "user": user}


@app.get("/api/products")
def list_products(response: Response) -> dict[str, object]:
	response.headers["Cache-Control"] = "no-store"
	with database_connection() as connection:
		rows = connection.execute(
			"""
			SELECT id, name, price, quantity, description, category, image,
				original_image_path, thumbnail_image_path, updated_at,
				(SELECT name FROM users WHERE users.id = products.seller_id) AS seller_name
			FROM products
			ORDER BY updated_at DESC, id DESC
			"""
		).fetchall()
		products = [product_response(row, connection) for row in rows]
	return {"products": products}


@app.get("/api/products/mine")
def list_my_products(
	response: Response,
	webui_session: str | None = Cookie(default=None, alias=SESSION_COOKIE),
) -> dict[str, object]:
	response.headers["Cache-Control"] = "no-store"
	user = require_session_user(webui_session)
	with database_connection() as connection:
		seed_default_products(connection, user["id"], str(user["email"]))
		rows = connection.execute(
			"""
			SELECT id, name, price, quantity, description, category, image,
				original_image_path, thumbnail_image_path, updated_at,
				(SELECT name FROM users WHERE users.id = products.seller_id) AS seller_name
			FROM products
			WHERE seller_id = ?
			ORDER BY updated_at DESC, id DESC
			""",
			(user["id"],),
		).fetchall()
		products = [product_response(row, connection) for row in rows]
	return {"products": products}


@app.get("/api/products/{product_id}")
def get_product(
	product_id: int,
	response: Response,
) -> dict[str, object]:
	response.headers["Cache-Control"] = "no-store"
	with database_connection() as connection:
		row = connection.execute(
			"""
			SELECT id, name, price, quantity, description, category, image,
				original_image_path, thumbnail_image_path, updated_at,
				(SELECT name FROM users WHERE users.id = products.seller_id) AS seller_name
			FROM products WHERE id = ?
			""",
			(product_id,),
		).fetchone()
		if row is None:
			raise HTTPException(status_code=404, detail="找不到商品")
		product = product_response(row, connection)
	return {"product": product}


def serve_product_image(product_id: int, image_index: int, variant: str) -> Response:
	if variant not in {"original", "thumbnail"}:
		raise HTTPException(status_code=404, detail="找不到圖片")
	with database_connection() as connection:
		row = connection.execute(
			"""
			SELECT image, original_image_path, thumbnail_image_path
			FROM products WHERE id = ?
			""",
			(product_id,),
		).fetchone()
		image_row = connection.execute(
			"""
			SELECT original_image_path, thumbnail_image_path
			FROM product_images
			WHERE product_id = ? AND position = ?
			""",
			(product_id, image_index),
		).fetchone()
	if row is None:
		raise HTTPException(status_code=404, detail="找不到商品")
	if image_index > 0 and image_row is None:
		raise HTTPException(status_code=404, detail="找不到圖片")

	column = "original_image_path" if variant == "original" else "thumbnail_image_path"
	image_name = image_row[column] if image_row else (
		row[column] if image_index == 0 else None
	)
	image_path = product_image_path(image_name)
	if image_path is not None:
		mime_type = next(
			(mime for mime, (_, extension) in IMAGE_FORMATS.items() if image_path.suffix == extension),
			"application/octet-stream",
		)
		return FileResponse(
			image_path,
			media_type=mime_type,
			headers={"Cache-Control": "no-cache"},
		)

	legacy_image = row["image"]
	if legacy_image.startswith("data:image/"):
		image_bytes, mime_type, _ = decode_image_data(legacy_image)
		return Response(
			content=image_bytes,
			media_type=mime_type,
			headers={"Cache-Control": "no-cache"},
		)
	raise HTTPException(status_code=404, detail="商品沒有這張圖片")


@app.get("/api/products/{product_id}/images/{variant}")
def get_product_image(product_id: int, variant: str) -> Response:
	return serve_product_image(product_id, 0, variant)


@app.get("/api/products/{product_id}/images/{image_index}/{variant}")
def get_product_image_at(product_id: int, image_index: int, variant: str) -> Response:
	if image_index < 0 or image_index >= MAX_PRODUCT_IMAGE_COUNT:
		raise HTTPException(status_code=404, detail="找不到圖片")
	return serve_product_image(product_id, image_index, variant)


@app.post("/api/products", status_code=201)
def create_product(
	body: ProductInput,
	webui_session: str | None = Cookie(default=None, alias=SESSION_COOKIE),
) -> dict[str, object]:
	user = require_session_user(webui_session)
	name, image, images = validate_product_input(body)
	description = body.description.strip() if body.description else ""
	now = datetime.now(timezone.utc).isoformat()
	saved_images = save_product_images(images) if images else []
	try:
		with database_connection() as connection:
			cursor = connection.execute(
				"""
				INSERT INTO products
					(seller_id, name, price, quantity, description, category, image,
					 original_image_path, thumbnail_image_path, created_at, updated_at)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
				""",
				(
					user["id"],
					name,
					body.price,
					body.quantity,
					description,
					body.category,
					image,
					None,
					None,
					now,
					now,
				),
			)
			connection.executemany(
				"""
				INSERT INTO product_images
					(product_id, position, original_image_path, thumbnail_image_path)
				VALUES (?, ?, ?, ?)
				""",
				[
					(cursor.lastrowid, position, original_name, thumbnail_name)
					for position, (original_name, thumbnail_name) in enumerate(saved_images)
				],
			)
			row = connection.execute(
				"""
				SELECT id, name, price, quantity, description, category, image,
					original_image_path, thumbnail_image_path, updated_at,
					(SELECT name FROM users WHERE users.id = products.seller_id) AS seller_name
				FROM products WHERE id = ?
				""",
				(cursor.lastrowid,),
			).fetchone()
			product = product_response(row, connection)
	except sqlite3.Error:
		delete_product_images(*(name for pair in saved_images for name in pair))
		raise
	return {"product": product}


@app.put("/api/products/{product_id}")
def update_product(
	product_id: int,
	body: ProductInput,
	webui_session: str | None = Cookie(default=None, alias=SESSION_COOKIE),
) -> dict[str, object]:
	user = require_session_user(webui_session)
	name, image, images = validate_product_input(body)
	description = body.description.strip() if body.description else ""
	now = datetime.now(timezone.utc).isoformat()
	new_images = save_product_images(images) if images else []
	old_image_names: list[str | None] = []
	try:
		with database_connection() as connection:
			row = connection.execute(
				"""
				SELECT seller_id, original_image_path, thumbnail_image_path
				FROM products WHERE id = ?
				""",
				(product_id,),
			).fetchone()
			if row is None:
				raise HTTPException(status_code=404, detail="找不到商品")
			if row["seller_id"] != user["id"]:
				raise HTTPException(status_code=403, detail="無權編輯此商品")

			if images is not None:
				old_image_rows = connection.execute(
					"""
					SELECT original_image_path, thumbnail_image_path
					FROM product_images WHERE product_id = ?
					""",
					(product_id,),
				).fetchall()
				old_image_names.extend(
					name
					for old_image in old_image_rows
					for name in (old_image["original_image_path"], old_image["thumbnail_image_path"])
				)
				old_image_names.extend((row["original_image_path"], row["thumbnail_image_path"]))
				connection.execute("DELETE FROM product_images WHERE product_id = ?", (product_id,))

			connection.execute(
				"""
				UPDATE products
				SET name = ?, price = ?, quantity = ?, description = ?, category = ?, image = ?,
					original_image_path = CASE WHEN ? THEN NULL ELSE original_image_path END,
					thumbnail_image_path = CASE WHEN ? THEN NULL ELSE thumbnail_image_path END,
					updated_at = ?
				WHERE id = ? AND seller_id = ?
				""",
				(
					name,
					body.price,
					body.quantity,
					description,
					body.category,
					image,
					images is not None,
					images is not None,
					now,
					product_id,
					user["id"],
				),
			)
			connection.executemany(
				"""
				INSERT INTO product_images
					(product_id, position, original_image_path, thumbnail_image_path)
				VALUES (?, ?, ?, ?)
				""",
				[
					(product_id, position, original_name, thumbnail_name)
					for position, (original_name, thumbnail_name) in enumerate(new_images)
				],
			)
			updated_row = connection.execute(
				"""
				SELECT id, name, price, quantity, description, category, image,
					original_image_path, thumbnail_image_path, updated_at,
					(SELECT name FROM users WHERE users.id = products.seller_id) AS seller_name
				FROM products WHERE id = ?
				""",
				(product_id,),
			).fetchone()
			product = product_response(updated_row, connection)
	except Exception:
		delete_product_images(*(name for pair in new_images for name in pair))
		raise
	if images is not None:
		delete_product_images(*old_image_names)
	return {"product": product}


@app.delete("/api/products/{product_id}")
def delete_product(
	product_id: int,
	webui_session: str | None = Cookie(default=None, alias=SESSION_COOKIE),
) -> dict[str, bool]:
	user = require_session_user(webui_session)
	with database_connection() as connection:
		row = connection.execute(
			"""
			SELECT seller_id, original_image_path, thumbnail_image_path
			FROM products WHERE id = ?
			""",
			(product_id,),
		).fetchone()
		if row is None:
			raise HTTPException(status_code=404, detail="找不到商品")
		if row["seller_id"] != user["id"]:
			raise HTTPException(status_code=403, detail="無權刪除此商品")
		image_rows = connection.execute(
			"""
			SELECT original_image_path, thumbnail_image_path
			FROM product_images WHERE product_id = ?
			""",
			(product_id,),
		).fetchall()
		connection.execute(
			"DELETE FROM products WHERE id = ? AND seller_id = ?",
			(product_id, user["id"]),
		)
	original_name = row["original_image_path"]
	thumbnail_name = row["thumbnail_image_path"]
	delete_product_images(
		original_name,
		thumbnail_name,
		*(name for image in image_rows for name in (
			image["original_image_path"],
			image["thumbnail_image_path"],
		)),
	)
	return {"deleted": True}


@app.post("/api/auth/logout")
def sign_out(
	response: Response,
	webui_session: str | None = Cookie(default=None, alias=SESSION_COOKIE),
) -> dict[str, bool]:
	if webui_session:
		with database_connection() as connection:
			connection.execute(
				"DELETE FROM sessions WHERE token_hash = ?",
				(session_token_hash(webui_session),),
			)
	response.delete_cookie(SESSION_COOKIE, path="/", httponly=True, samesite="lax")
	return {"authenticated": False}


@app.get("/manifest.json", include_in_schema=False)
def get_manifest() -> FileResponse:
	return FileResponse(
		Path(__file__).with_name("manifest.json"),
		media_type="application/manifest+json",
	)


# Serve the sibling asset directories at the URLs used by the HTML pages.
app.mount("/css", StaticFiles(directory="site/css"), name="css")
app.mount("/js", StaticFiles(directory="site/js"), name="js")
app.mount("/assets", StaticFiles(directory="site/assets"), name="assets")


# html=True makes the folder's index.html available at the mount root.
#app.mount("/", StaticFiles(directory="site/html", html=True), name="site-prefixed")
app.mount("/", StaticFiles(directory="site/html", html=True), name="site")
#app.mount("/site", (StaticFiles(directory="site")), name="site")