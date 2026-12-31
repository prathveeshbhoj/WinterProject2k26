import os
from dotenv import load_dotenv
from supabase import create_client

load_dotenv()
supabase = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_KEY"])
result = (supabase.table("bhandaras")
    .select("food_details, starts_at, ends_at, locations(name)")
    .execute())

for b in result.data:
    location = b.get("locations") or {}
    print(location.get("name", "Unknown location"), "-", b.get("food_details"), "- until", b.get("ends_at"))