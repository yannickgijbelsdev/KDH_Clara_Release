import asyncio,os,sys,pyotp
from dotenv import load_dotenv; load_dotenv('/app/backend/.env')
from motor.motor_asyncio import AsyncIOMotorClient
db=AsyncIOMotorClient(os.environ['MONGO_URL'])[os.environ['DB_NAME']]
async def m():
    u=await db.users.find_one({"email":sys.argv[1]},{"totp_secret":1})
    print(pyotp.TOTP(u['totp_secret']).now())
asyncio.run(m())
