import dotenv from 'dotenv';
import logger from './services/logger_service.js';
import pkg from 'discord.js';
import CommandController from './controllers/CommandController.js';
import { db } from './configs/database.js';
import EventController from './controllers/EventController.js';

const { Client, Intents } = pkg;

// Intialized env
dotenv.config();

// Get Token
const token = process.env.BOT_TOKEN;

try {
    console.log(`ATRI Bot ${process.env.VERSION}`);
    // Create Discord.js Client Instance
    const client = new Client({ intents: [
        Intents.FLAGS.GUILDS,
        Intents.FLAGS.GUILD_MEMBERS,
        Intents.FLAGS.GUILD_MESSAGES,
        Intents.FLAGS.GUILD_MESSAGE_REACTIONS] });

    // Initialized Command and Event Controller
    CommandController(client);
    EventController(client);

    // Login to Discord with your token
    client.login(token);
}
catch (ex) {
    console.log(ex);
    // logger.error(ex);
}
