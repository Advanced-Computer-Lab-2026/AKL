/**
 * @file db.js
 * @description Configuration and initialization of the MongoDB connection using Mongoose.
 */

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

/**
 * Establishes a connection to the MongoDB database using the URI from the environment configuration.
 *
 * @async
 * @function connectDB
 * @returns {Promise<void>} A promise that resolves when the connection is successfully established.
 * @throws {Error} If the connection to MongoDB fails.
 */
const connectDB = async () => {
	await mongoose.connect(env.mongodbUri);
};

module.exports = connectDB;
