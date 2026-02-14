from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
import os
import logging
from pathlib import Path
from pydantic import BaseModel, EmailStr, Field
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone
import jwt
from supabase import create_client, Client
import bcrypt

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

SUPABASE_URL = os.environ['SUPABASE_URL']
SUPABASE_KEY = os.environ['SUPABASE_SERVICE_ROLE_KEY']
JWT_SECRET = os.environ['JWT_SECRET']

supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

app = FastAPI()
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

class UserSignup(BaseModel):
    email: EmailStr
    password: str
    full_name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class GameCreate(BaseModel):
    title: str
    description: str
    price: float
    category_id: int
    image_url: str
    rating: float = 4.5

class CartItem(BaseModel):
    game_id: int
    quantity: int = 1

class OrderCreate(BaseModel):
    billing_name: str
    billing_email: EmailStr
    billing_address: str
    billing_city: str
    billing_zip: str
    total_price: float

class ReviewCreate(BaseModel):
    game_id: int
    rating: int
    comment: str

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_token(user_id: str) -> str:
    return jwt.encode({'user_id': user_id}, JWT_SECRET, algorithm='HS256')

def verify_token(token: str) -> Optional[str]:
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
        return payload.get('user_id')
    except:
        return None

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    user_id = verify_token(credentials.credentials)
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    response = supabase.table('users').select('*').eq('id', user_id).execute()
    if not response.data:
        raise HTTPException(status_code=404, detail="User not found")
    return response.data[0]

@api_router.post("/auth/signup")
async def signup(user: UserSignup):
    existing = supabase.table('users').select('id').eq('email', user.email).execute()
    if existing.data:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    hashed = hash_password(user.password)
    new_user = {
        'email': user.email,
        'password': hashed,
        'full_name': user.full_name,
        'role': 'user',
        'created_at': datetime.now(timezone.utc).isoformat()
    }
    response = supabase.table('users').insert(new_user).execute()
    user_data = response.data[0]
    token = create_token(str(user_data['id']))
    return {'token': token, 'user': {'id': user_data['id'], 'email': user_data['email'], 'full_name': user_data['full_name'], 'role': user_data['role']}}

@api_router.post("/auth/login")
async def login(credentials: UserLogin):
    response = supabase.table('users').select('*').eq('email', credentials.email).execute()
    if not response.data:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    user = response.data[0]
    if not verify_password(credentials.password, user['password']):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = create_token(str(user['id']))
    return {'token': token, 'user': {'id': user['id'], 'email': user['email'], 'full_name': user['full_name'], 'role': user['role']}}

@api_router.get("/auth/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    return {'id': current_user['id'], 'email': current_user['email'], 'full_name': current_user['full_name'], 'role': current_user['role']}

@api_router.get("/categories")
async def get_categories():
    response = supabase.table('categories').select('*').order('name').execute()
    return response.data

@api_router.get("/games")
async def get_games(category_id: Optional[int] = None, search: Optional[str] = None, sort: Optional[str] = None, limit: int = 12, offset: int = 0):
    query = supabase.table('games').select('*, categories(name)')
    
    if category_id:
        query = query.eq('category_id', category_id)
    if search:
        query = query.ilike('title', f'%{search}%')
    
    if sort == 'price_asc':
        query = query.order('price', desc=False)
    elif sort == 'price_desc':
        query = query.order('price', desc=True)
    elif sort == 'rating':
        query = query.order('rating', desc=True)
    else:
        query = query.order('id', desc=True)
    
    count_response = supabase.table('games').select('id', count='exact').execute()
    total = count_response.count
    
    response = query.range(offset, offset + limit - 1).execute()
    return {'games': response.data, 'total': total}

@api_router.get("/games/{game_id}")
async def get_game(game_id: int):
    response = supabase.table('games').select('*, categories(name)').eq('id', game_id).execute()
    if not response.data:
        raise HTTPException(status_code=404, detail="Game not found")
    return response.data[0]

@api_router.post("/games")
async def create_game(game: GameCreate, current_user: dict = Depends(get_current_user)):
    if current_user['role'] != 'admin':
        raise HTTPException(status_code=403, detail="Admin access required")
    
    new_game = game.model_dump()
    new_game['created_at'] = datetime.now(timezone.utc).isoformat()
    response = supabase.table('games').insert(new_game).execute()
    return response.data[0]

@api_router.put("/games/{game_id}")
async def update_game(game_id: int, game: GameCreate, current_user: dict = Depends(get_current_user)):
    if current_user['role'] != 'admin':
        raise HTTPException(status_code=403, detail="Admin access required")
    
    response = supabase.table('games').update(game.model_dump()).eq('id', game_id).execute()
    return response.data[0]

@api_router.delete("/games/{game_id}")
async def delete_game(game_id: int, current_user: dict = Depends(get_current_user)):
    if current_user['role'] != 'admin':
        raise HTTPException(status_code=403, detail="Admin access required")
    
    supabase.table('games').delete().eq('id', game_id).execute()
    return {'message': 'Game deleted'}

@api_router.get("/cart")
async def get_cart(current_user: dict = Depends(get_current_user)):
    response = supabase.table('cart').select('*, games(*)').eq('user_id', current_user['id']).execute()
    return response.data

@api_router.post("/cart")
async def add_to_cart(item: CartItem, current_user: dict = Depends(get_current_user)):
    existing = supabase.table('cart').select('*').eq('user_id', current_user['id']).eq('game_id', item.game_id).execute()
    
    if existing.data:
        new_quantity = existing.data[0]['quantity'] + item.quantity
        response = supabase.table('cart').update({'quantity': new_quantity}).eq('id', existing.data[0]['id']).execute()
        return response.data[0]
    
    new_item = {
        'user_id': current_user['id'],
        'game_id': item.game_id,
        'quantity': item.quantity,
        'created_at': datetime.now(timezone.utc).isoformat()
    }
    response = supabase.table('cart').insert(new_item).execute()
    return response.data[0]

@api_router.put("/cart/{cart_id}")
async def update_cart_item(cart_id: int, quantity: int, current_user: dict = Depends(get_current_user)):
    response = supabase.table('cart').update({'quantity': quantity}).eq('id', cart_id).eq('user_id', current_user['id']).execute()
    return response.data[0]

@api_router.delete("/cart/{cart_id}")
async def remove_from_cart(cart_id: int, current_user: dict = Depends(get_current_user)):
    supabase.table('cart').delete().eq('id', cart_id).eq('user_id', current_user['id']).execute()
    return {'message': 'Item removed'}

@api_router.post("/orders")
async def create_order(order: OrderCreate, current_user: dict = Depends(get_current_user)):
    cart_items = supabase.table('cart').select('*, games(*)').eq('user_id', current_user['id']).execute()
    
    if not cart_items.data:
        raise HTTPException(status_code=400, detail="Cart is empty")
    
    new_order = {
        'user_id': current_user['id'],
        'total_price': order.total_price,
        'billing_name': order.billing_name,
        'billing_email': order.billing_email,
        'billing_address': order.billing_address,
        'billing_city': order.billing_city,
        'billing_zip': order.billing_zip,
        'status': 'completed',
        'created_at': datetime.now(timezone.utc).isoformat()
    }
    order_response = supabase.table('orders').insert(new_order).execute()
    order_id = order_response.data[0]['id']
    
    for item in cart_items.data:
        order_item = {
            'order_id': order_id,
            'game_id': item['game_id'],
            'quantity': item['quantity'],
            'price': item['games']['price']
        }
        supabase.table('order_items').insert(order_item).execute()
    
    supabase.table('cart').delete().eq('user_id', current_user['id']).execute()
    
    return order_response.data[0]

@api_router.get("/orders")
async def get_orders(current_user: dict = Depends(get_current_user)):
    response = supabase.table('orders').select('*, order_items(*, games(*))').eq('user_id', current_user['id']).order('created_at', desc=True).execute()
    return response.data

@api_router.get("/reviews/{game_id}")
async def get_reviews(game_id: int):
    response = supabase.table('reviews').select('*, users(full_name)').eq('game_id', game_id).order('created_at', desc=True).execute()
    return response.data

@api_router.post("/reviews")
async def create_review(review: ReviewCreate, current_user: dict = Depends(get_current_user)):
    new_review = {
        'user_id': current_user['id'],
        'game_id': review.game_id,
        'rating': review.rating,
        'comment': review.comment,
        'created_at': datetime.now(timezone.utc).isoformat()
    }
    response = supabase.table('reviews').insert(new_review).execute()
    return response.data[0]

@api_router.get("/wishlist")
async def get_wishlist(current_user: dict = Depends(get_current_user)):
    response = supabase.table('wishlist').select('*, games(*)').eq('user_id', current_user['id']).execute()
    return response.data

@api_router.post("/wishlist/{game_id}")
async def add_to_wishlist(game_id: int, current_user: dict = Depends(get_current_user)):
    existing = supabase.table('wishlist').select('*').eq('user_id', current_user['id']).eq('game_id', game_id).execute()
    if existing.data:
        raise HTTPException(status_code=400, detail="Already in wishlist")
    
    new_item = {
        'user_id': current_user['id'],
        'game_id': game_id,
        'created_at': datetime.now(timezone.utc).isoformat()
    }
    response = supabase.table('wishlist').insert(new_item).execute()
    return response.data[0]

@api_router.delete("/wishlist/{game_id}")
async def remove_from_wishlist(game_id: int, current_user: dict = Depends(get_current_user)):
    supabase.table('wishlist').delete().eq('user_id', current_user['id']).eq('game_id', game_id).execute()
    return {'message': 'Removed from wishlist'}

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)