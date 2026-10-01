const mongoose = require('mongoose');
const env = require('./env');

mongoose.connection.on('connected', () => {
	console.log('MongoDB connected');
});

mongoose.connection.on('error', (error) => {
	console.error('MongoDB connection error:', error.message);
});

mongoose.connection.on('disconnected', () => {
	console.warn('MongoDB disconnected');
});

const connectDB = async () => {
	await mongoose.connect(env.mongodbUri);
};

module.exports = connectDB;
