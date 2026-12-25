import { connectDb, disconnectDb } from '../config/db.js';
import { Shop } from '../models/Shop.js';
import { User } from '../models/User.js';
import { hashPassword } from '../services/auth.service.js';

const SHOPS = [
  { name: 'Block 34 Print Point', location: 'Block 34, ground floor' },
  { name: 'Library Copy Desk', location: 'Central Library, level 1' },
];
const PRICING = { bwPerPagePaise: 200, colorPerPagePaise: 1000 }; // demo rates

/** Safe to run again: it creates what is missing and resets only the demo passwords. */
export async function seed({ studentPassword, shopkeeperPassword, adminPassword }) {
  const shops = [];
  for (const { name, location } of SHOPS) {
    shops.push(
      await Shop.findOneAndUpdate(
        { name },
        { $setOnInsert: { location, pricing: PRICING } },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
      ),
    );
  }
  const people = [
    { name: 'Asha', email: 'student@printx.test', password: studentPassword },
    { name: 'Rahul', email: 'student2@printx.test', password: studentPassword },
    ...['shop@printx.test', 'shop2@printx.test'].map((email, i) => ({
      name: ['Meera', 'Imran'][i],
      email,
      role: 'shopkeeper',
      shopId: shops[i]._id,
      password: shopkeeperPassword,
    })),
    { name: 'Campus admin', email: 'admin@printx.test', role: 'admin', password: adminPassword },
  ];
  for (const { email, password, role = 'student', ...rest } of people) {
    await User.updateOne(
      { email },
      {
        $set: { passwordHash: await hashPassword(password), mustChangePassword: false },
        $setOnInsert: { role, ...rest },
      },
      { upsert: true, setDefaultsOnInsert: true },
    );
  }
  return people.map(({ email, role = 'student' }) => ({ email, role }));
}

async function main() {
  const need = (key) => {
    const value = process.env[key];
    if (!value) throw new Error(`Set ${key} in backend/.env first.`);
    if (key.startsWith('SEED_') && (value === 'choose-one' || value.length < 8)) {
      throw new Error(`${key} must be your own password of at least 8 characters.`);
    }
    return value;
  };
  const passwords = {
    studentPassword: need('SEED_STUDENT_PASSWORD'),
    shopkeeperPassword: need('SEED_SHOPKEEPER_PASSWORD'),
    adminPassword: need('SEED_ADMIN_PASSWORD'),
  };
  await connectDb(need('MONGODB_URI'));
  console.table(await seed(passwords));
  console.log('Demo shops and accounts are ready. Passwords are the ones in backend/.env.');
}

if (process.argv[1] === import.meta.filename) {
  main()
    .catch((err) => {
      console.error(err.message);
      process.exitCode = 1;
    })
    .finally(disconnectDb);
}
