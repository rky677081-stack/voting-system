const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const User = require('./models/User');
const Candidate = require('./models/Candidate');

// Sample data for seeding
const sampleCandidates = [
  {
    name: "Rajesh Kumar Singh",
    party: "Bharatiya Janata Party",
    symbol: "🪷",
    constituency: "New Delhi",
    state: "Delhi",
    age: 45,
    education: "MBA, Delhi University",
    criminalRecord: false,
    assets: 5000000,
    manifesto: "Focus on digital infrastructure and job creation for youth."
  },
  {
    name: "Priya Sharma",
    party: "Indian National Congress",
    symbol: "✋",
    constituency: "New Delhi",
    state: "Delhi",
    age: 42,
    education: "MA Political Science, JNU",
    criminalRecord: false,
    assets: 3500000,
    manifesto: "Emphasis on education reform and women empowerment."
  },
  {
    name: "Amit Patel",
    party: "Aam Aadmi Party",
    symbol: "🧹",
    constituency: "New Delhi",
    state: "Delhi",
    age: 38,
    education: "B.Tech IIT Delhi",
    criminalRecord: false,
    assets: 2000000,
    manifesto: "Anti-corruption measures and transparent governance."
  },
  {
    name: "Sunita Devi",
    party: "Bahujan Samaj Party",
    symbol: "🐘",
    constituency: "Mumbai North",
    state: "Maharashtra",
    age: 50,
    education: "LLB, Mumbai University",
    criminalRecord: false,
    assets: 4200000,
    manifesto: "Social justice and upliftment of marginalized communities."
  },
  {
    name: "Vikram Reddy",
    party: "Telugu Desam Party",
    symbol: "🚲",
    constituency: "Hyderabad",
    state: "Telangana",
    age: 47,
    education: "MSc Agriculture",
    criminalRecord: false,
    assets: 6000000,
    manifesto: "Agricultural development and rural infrastructure."
  }
];

const sampleAdmin = {
  voterId: "ADM0000001",
  name: "Election Commissioner",
  email: "admin@eci.gov.in",
  phone: "9876543210",
  aadharNumber: "123456789012",
  password: "admin123",
  constituency: "Central Delhi",
  state: "Delhi",
  hasVoted: false,
  isVerified: true,
  role: "admin"
};

const sampleVoters = [
  {
    voterId: "DEL1234567",
    name: "Rahul Gupta",
    email: "rahul.gupta@email.com",
    phone: "9876543211",
    aadharNumber: "123456789013",
    password: "voter123",
    constituency: "New Delhi",
    state: "Delhi",
    hasVoted: false,
    isVerified: true,
    role: "voter"
  },
  {
    voterId: "MUM2345678",
    name: "Anjali Mehta",
    email: "anjali.mehta@email.com",
    phone: "9876543212",
    aadharNumber: "123456789014",
    password: "voter123",
    constituency: "Mumbai North",
    state: "Maharashtra",
    hasVoted: false,
    isVerified: true,
    role: "voter"
  },
  {
    voterId: "HYD3456789",
    name: "Kiran Kumar",
    email: "kiran.kumar@email.com",
    phone: "9876543213",
    aadharNumber: "123456789015",
    password: "voter123",
    constituency: "Hyderabad",
    state: "Telangana",
    hasVoted: false,
    isVerified: true,
    role: "voter"
  }
];

async function seedDatabase() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Clear existing data
    await User.deleteMany({});
    await Candidate.deleteMany({});
    console.log('Cleared existing data');

    // Create admin user
    const admin = new User(sampleAdmin);
    await admin.save();
    console.log('Admin user created');

    // Create sample voters
    for (const voterData of sampleVoters) {
      const voter = new User(voterData);
      await voter.save();
    }
    console.log('Sample voters created');

    // Create sample candidates
    for (const candidateData of sampleCandidates) {
      const candidate = new Candidate(candidateData);
      await candidate.save();
    }
    console.log('Sample candidates created');

    console.log('\n=== SEEDING COMPLETED ===');
    console.log('\nAdmin Login Credentials:');
    console.log('Voter ID: ADM0000001');
    console.log('Password: admin123');
    
    console.log('\nSample Voter Login Credentials:');
    console.log('Voter ID: DEL1234567, Password: voter123 (New Delhi)');
    console.log('Voter ID: MUM2345678, Password: voter123 (Mumbai North)');
    console.log('Voter ID: HYD3456789, Password: voter123 (Hyderabad)');

    console.log('\nCandidates added for constituencies:');
    console.log('- New Delhi: 3 candidates');
    console.log('- Mumbai North: 1 candidate');
    console.log('- Hyderabad: 1 candidate');

    process.exit(0);
  } catch (error) {
    console.error('Seeding failed:', error);
    process.exit(1);
  }
}

// Run seeding
seedDatabase();