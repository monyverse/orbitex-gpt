
import { PrismaClient } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';
const prisma = new PrismaClient();

async function main(){
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@orbitex.test';
  const pw = process.env.ADMIN_PW || 'password123';
  const existing = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (!existing){
    const hash = bcrypt.hashSync(pw, 10);
    const user = await prisma.user.create({ data: { email: adminEmail, password: hash, isAdmin: true } });
    console.log('Created admin', user.email);
    await prisma.balance.createMany({ data: [
      { userId: user.id, asset: 'USD', amount: 100000 },
      { userId: user.id, asset: 'BTC', amount: 1.234 }
    ]});
    console.log('Seeded balances');
  } else {
    console.log('Admin exists');
  }
}

main().then(()=>process.exit()).catch(e=>{ console.error(e); process.exit(1); });
