import { createClient } from 'redis';
import dotenv from 'dotenv';
import logger from '../services/logger_service.js';

dotenv.config();

const redisClient = createClient({
    url: process.env.REDIS_URL || 'redis://localhost:6379'
});

redisClient.on('error', (error) => {
    console.error('Redis Client Error:', error);
    // logger.error('Redis Client Error:', error);
});

redisClient.on('connect', () => {
    console.log('Redis Connected');
    // logger.info('Redis Connected');
});

// Connect to Redis
await redisClient.connect();

export const redis = redisClient;
