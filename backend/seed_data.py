import os
from supabase import create_client
from dotenv import load_dotenv
import bcrypt

load_dotenv()

SUPABASE_URL = os.environ['SUPABASE_URL']
SUPABASE_KEY = os.environ['SUPABASE_SERVICE_ROLE_KEY']

supabase = create_client(SUPABASE_URL, SUPABASE_KEY)

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def seed_database():
    print("Starting database seeding...")
    
    # Create tables
    print("Creating tables...")
    
    # Categories - First check if they exist
    try:
        existing_cats = supabase.table('categories').select('*').execute()
        if not existing_cats.data:
            categories = [
                {'name': 'Action'},
                {'name': 'RPG'},
                {'name': 'Strategy'},
                {'name': 'Racing'},
                {'name': 'Adventure'},
                {'name': 'Simulation'},
                {'name': 'Sports'},
                {'name': 'Shooter'}
            ]
            cat_response = supabase.table('categories').insert(categories).execute()
            print(f"Created {len(cat_response.data)} categories")
        else:
            print(f"Categories already exist: {len(existing_cats.data)} categories")
    except Exception as e:
        print(f"Error with categories: {e}")
    
    # Admin user - Check if exists first
    try:
        existing_admin = supabase.table('users').select('*').eq('email', 'admin@cheapgames39.com').execute()
        if not existing_admin.data:
            admin_password = hash_password('Admin@123')
            admin_user = {
                'email': 'admin@cheapgames39.com',
                'password': admin_password,
                'full_name': 'Admin User',
                'role': 'admin'
            }
            user_response = supabase.table('users').insert(admin_user).execute()
            print(f"Created admin user: admin@cheapgames39.com")
        else:
            print("Admin user already exists")
    except Exception as e:
        print(f"Error with admin user: {e}")
    
    # Games
    games = [
        {'title': 'Cyberpunk 2077', 'description': 'An open-world action-adventure RPG set in Night City, a megalopolis obsessed with power, glamour, and body modification.', 'price': 1999, 'category_id': 1, 'image_url': 'https://images.unsplash.com/photo-1636036704268-017faa3b6557?w=500', 'rating': 4.5},
        {'title': 'The Witcher 3', 'description': 'Epic open-world RPG following Geralt of Rivia, a monster hunter searching for his adopted daughter.', 'price': 899, 'category_id': 2, 'image_url': 'https://images.unsplash.com/photo-1727047022121-8ab1768f2e38?w=500', 'rating': 4.9},
        {'title': 'Red Dead Redemption 2', 'description': 'Western action-adventure game set in 1899 America. Follow Arthur Morgan and the Van der Linde gang.', 'price': 2499, 'category_id': 5, 'image_url': 'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=500', 'rating': 4.8},
        {'title': 'Grand Theft Auto V', 'description': 'Action-adventure game in Los Santos. Play three protagonists in an interconnected story of heists and crime.', 'price': 1299, 'category_id': 1, 'image_url': 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=500', 'rating': 4.7},
        {'title': 'Elden Ring', 'description': 'Fantasy action RPG developed by FromSoftware. Explore the Lands Between in this challenging adventure.', 'price': 2799, 'category_id': 2, 'image_url': 'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?w=500', 'rating': 4.8},
        {'title': 'Forza Horizon 5', 'description': 'Open-world racing game set in Mexico. Drive hundreds of cars through diverse landscapes.', 'price': 1799, 'category_id': 4, 'image_url': 'https://images.unsplash.com/photo-1626966371825-89713ebd6a32?w=500', 'rating': 4.6},
        {'title': 'Call of Duty: Modern Warfare II', 'description': 'First-person shooter featuring Task Force 141 in a global conflict against a new threat.', 'price': 2999, 'category_id': 8, 'image_url': 'https://images.unsplash.com/photo-1752958895370-c69ac9b63573?w=500', 'rating': 4.4},
        {'title': 'Resident Evil 4 Remake', 'description': 'Survival horror game following Leon S. Kennedy on a mission to rescue the President\'s daughter.', 'price': 2199, 'category_id': 1, 'image_url': 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=500', 'rating': 4.7},
        {'title': 'Starfield', 'description': 'Space exploration RPG. Journey through the cosmos in this next-generation role-playing game.', 'price': 2599, 'category_id': 2, 'image_url': 'https://images.unsplash.com/photo-1614732414444-096e5f1122d5?w=500', 'rating': 4.3},
        {'title': 'Baldur\'s Gate 3', 'description': 'Next-generation RPG set in the Forgotten Realms. Gather your party and return to the Forgotten Realms.', 'price': 2399, 'category_id': 2, 'image_url': 'https://images.unsplash.com/photo-1552820728-8b83bb6b773f?w=500', 'rating': 4.9},
        {'title': 'Spider-Man Remastered', 'description': 'Action-adventure game featuring Marvel\'s Spider-Man. Swing through New York City.', 'price': 1899, 'category_id': 1, 'image_url': 'https://images.unsplash.com/photo-1635805737707-575885ab0820?w=500', 'rating': 4.8},
        {'title': 'Hogwarts Legacy', 'description': 'Action RPG set in the 1800s wizarding world. Experience life as a student at Hogwarts.', 'price': 2299, 'category_id': 2, 'image_url': 'https://images.unsplash.com/photo-1551269901-5c5e14c25df7?w=500', 'rating': 4.5},
        {'title': 'God of War', 'description': 'Action-adventure game following Kratos and his son Atreus in the Norse mythology realm.', 'price': 1999, 'category_id': 1, 'image_url': 'https://images.unsplash.com/photo-1511882150382-421056c89033?w=500', 'rating': 4.9},
        {'title': 'FIFA 24', 'description': 'The world\'s most popular football simulation. Play with thousands of authentic players and teams.', 'price': 2799, 'category_id': 7, 'image_url': 'https://images.unsplash.com/photo-1579952363873-27f3bade9f55?w=500', 'rating': 4.2},
        {'title': 'Assassin\'s Creed Valhalla', 'description': 'Action RPG set in the Viking Age. Raid your enemies and build your settlement.', 'price': 1599, 'category_id': 1, 'image_url': 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=500', 'rating': 4.4},
        {'title': 'Civilization VI', 'description': 'Turn-based strategy game. Build an empire to stand the test of time.', 'price': 1299, 'category_id': 3, 'image_url': 'https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?w=500', 'rating': 4.6},
        {'title': 'Age of Empires IV', 'description': 'Real-time strategy game featuring historical civilizations and epic battles.', 'price': 1799, 'category_id': 3, 'image_url': 'https://images.unsplash.com/photo-1493711662062-fa541adb3fc8?w=500', 'rating': 4.5},
        {'title': 'Microsoft Flight Simulator', 'description': 'Ultra-realistic flight simulation. Fly detailed aircraft around the entire planet.', 'price': 2199, 'category_id': 6, 'image_url': 'https://images.unsplash.com/photo-1540962351504-03099e0a754b?w=500', 'rating': 4.7},
        {'title': 'Halo Infinite', 'description': 'First-person shooter featuring the iconic Master Chief. Save humanity from the Banished.', 'price': 1499, 'category_id': 8, 'image_url': 'https://images.unsplash.com/photo-1612287230202-1ff1d85d1bdf?w=500', 'rating': 4.3},
        {'title': 'Doom Eternal', 'description': 'Fast-paced first-person shooter. Battle demons across dimensions as the Doom Slayer.', 'price': 999, 'category_id': 8, 'image_url': 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=500', 'rating': 4.6},
        {'title': 'Dark Souls III', 'description': 'Action RPG known for its challenging gameplay. Face formidable enemies in a dark fantasy world.', 'price': 1199, 'category_id': 2, 'image_url': 'https://images.unsplash.com/photo-1556438758-8d49568ce18e?w=500', 'rating': 4.7},
        {'title': 'Sekiro: Shadows Die Twice', 'description': 'Action-adventure game set in Sengoku-era Japan. Master the art of the blade.', 'price': 1799, 'category_id': 1, 'image_url': 'https://images.unsplash.com/photo-1555864326-5cf22ef123cf?w=500', 'rating': 4.8},
        {'title': 'Far Cry 6', 'description': 'First-person shooter set on a tropical island. Fight against a ruthless dictator.', 'price': 1899, 'category_id': 1, 'image_url': 'https://images.unsplash.com/photo-1547394765-185e1e68f34e?w=500', 'rating': 4.3},
        {'title': 'Total War: Warhammer III', 'description': 'Strategy game combining turn-based empire building with real-time tactical battles.', 'price': 2299, 'category_id': 3, 'image_url': 'https://images.unsplash.com/photo-1531525962432-e7b892d4c422?w=500', 'rating': 4.5},
        {'title': 'The Sims 4', 'description': 'Life simulation game. Create unique Sims and build their dream homes.', 'price': 899, 'category_id': 6, 'image_url': 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=500', 'rating': 4.4},
        {'title': 'Minecraft', 'description': 'Sandbox game about placing blocks and going on adventures. Build anything you can imagine.', 'price': 799, 'category_id': 6, 'image_url': 'https://images.unsplash.com/photo-1587813369290-091c9d432daf?w=500', 'rating': 4.8},
        {'title': 'Terraria', 'description': '2D sandbox adventure. Dig, fight, explore, and build in a procedurally generated world.', 'price': 299, 'category_id': 5, 'image_url': 'https://images.unsplash.com/photo-1566577134770-3d85bb3a9cc4?w=500', 'rating': 4.7},
        {'title': 'Stardew Valley', 'description': 'Farming simulation RPG. Build the farm of your dreams in this peaceful countryside.', 'price': 399, 'category_id': 6, 'image_url': 'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=500', 'rating': 4.9},
        {'title': 'Valheim', 'description': 'Survival and exploration game set in a procedurally-generated purgatory inspired by Viking culture.', 'price': 599, 'category_id': 5, 'image_url': 'https://images.unsplash.com/photo-1580327344181-c1163234e5a0?w=500', 'rating': 4.6},
        {'title': 'It Takes Two', 'description': 'Co-op action-adventure game about a couple on the brink of divorce turned into dolls.', 'price': 1299, 'category_id': 5, 'image_url': 'https://images.unsplash.com/photo-1550684376-efcbd6e3f031?w=500', 'rating': 4.9}
    ]
    
    supabase.table('games').delete().neq('id', 0).execute()
    games_response = supabase.table('games').insert(games).execute()
    print(f"Created {len(games_response.data)} games")
    
    print("Database seeding completed successfully!")

if __name__ == "__main__":
    seed_database()