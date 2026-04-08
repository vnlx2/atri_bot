import { schedule } from 'node-cron';
import dotenv from 'dotenv';
import logger from './logger_service.js';
import AkashicBirthday from '../models/AkashicBirthday.js';
import { redis } from '../configs/redis.js';

dotenv.config();

const BIRTHDAY_REDIS_KEY = 'aroc_birthdays';

const changeTimezone = (date, timeZone) => {
    if (typeof date === 'string') {
        return new Date(
            new Date(date).toLocaleString('en-US', {
                timeZone,
            }),
        );
    }

    return new Date(
        date.toLocaleString('en-US', {
            timeZone,
        }),
    );
}

const clearBirthdayRole = async (guild) => {
    const birthdayUsers = await redis.sMembers(BIRTHDAY_REDIS_KEY);

    for (const userId of birthdayUsers)
    {
        try 
        {
            const user = await guild.members.fetch(userId);
            await user.roles.remove(process.env.AKASHIC_BIRTHDAY_ROLE_ID);
        }
        catch (err)
        {
            console.error("Failed to remove birthday role from a member.");
            console.error(err);
        }
    }

    if (birthdayUsers.length) {
        await redis.del(BIRTHDAY_REDIS_KEY);
    }
}

const getBirthdayUsers = async () => {
    try 
    {
        const currentDate = changeTimezone(new Date(), 'Asia/Jakarta');
        const users = await AkashicBirthday.find({ month: currentDate.getMonth()+1, day: currentDate.getDate() })
        return users;
    }
    catch (err)
    {
        throw err;
    }
}

const setBirthdayUsers = async (user, client, guild) => {
    try 
    {
        const member = await guild.members.fetch(user._id);
        await member.roles.add(process.env.AKASHIC_BIRTHDAY_ROLE_ID);
        await redis.sAdd(BIRTHDAY_REDIS_KEY, user._id.toString());
        await client.channels.cache.get(process.env.AKASHIC_CHANNEL_ID)
            .send(`Waaahhh.... Ada yang dapat Role <@&${process.env.AKASHIC_BIRTHDAY_ROLE_ID}> nih... Happy Birthday, <@${user._id}> 🎉🎉🎉`);
        console.info('Set birthday users success.');
    }
    catch (err)
    {
        throw err;
    }
}

const processBirthday = async (client, guild) => {
    try
    {
        console.info('Birthday Schedule Start');

        await clearBirthdayRole(guild);

        const users = await getBirthdayUsers();
        if (!users.length) {
            console.info('No one have a birthday today.');
        }

        for (const user of users) {
            await setBirthdayUsers(user, client, guild);
        }
        return 0;
    }
    catch (err)
    {
        console.error('An error has occured in Birthday Scheduler Process.');
        console.error(err);
        // logger.error(err);
    }
}

const initialized = async (client) => {
    try {
        const guild = await client.guilds.cache.get(process.env.AKASHIC_SERVER_ID);
        console.info('Initialized Birthday Schedule');
        schedule('0 0 * * *', async () => await processBirthday(client, guild), {
            scheduled: true,
            timezone: "Asia/Jakarta"
        });
    }
    catch (err) {
        console.error('An error has occured in Birthday Scheduler Initializer.');
        console.error(err);
        // logger.error(err);
    }
}

export default initialized;