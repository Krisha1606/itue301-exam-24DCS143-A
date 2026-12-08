require('dotenv').config();
const mongoose = require('mongoose');
const Hub = require('./models/Hub');

const INITIAL_HUBS = [
  {
    name: 'Ahmedabad Central Hub',
    city: 'Ahmedabad',
    pincode: '380001',
    isOperational: true,
  },
  {
    name: 'Surat Diamond Hub',
    city: 'Surat',
    pincode: '395003',
    isOperational: true,
  },
  {
    name: 'Vadodara Express Hub',
    city: 'Vadodara',
    pincode: '390001',
    isOperational: true,
  },
  {
    name: 'Rajkot Regional Hub',
    city: 'Rajkot',
    pincode: '360001',
    isOperational: true,
  },
  {
    name: 'Bhavnagar Maintenance Hub',
    city: 'Bhavnagar',
    pincode: '364001',
    isOperational: false,
  },
];

async function seedHubs() {
  if (!process.env.MONGO_URI) {
    console.error('Error: MONGO_URI is missing in backend/.env');
    process.exit(1);
  }

  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB for hub seeding.');

    for (const hub of INITIAL_HUBS) {
      await Hub.findOneAndUpdate(
        { name: hub.name, pincode: hub.pincode },
        { $setOnInsert: hub },
        { upsert: true, new: true, runValidators: true }
      );
    }

    const totalHubs = await Hub.countDocuments();
    const operationalHubs = await Hub.countDocuments({ isOperational: true });
    const inactiveHubs = await Hub.countDocuments({ isOperational: false });
    console.log(
      `Hub seeding complete. Total hubs: ${totalHubs} (operational: ${operationalHubs}, non-operational: ${inactiveHubs})`
    );
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('Failed to seed hubs:', error.message);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  }
}

seedHubs();
