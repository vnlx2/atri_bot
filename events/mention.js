import {readFileSync} from 'fs';
import fs from 'fs';
import dotenv from 'dotenv';
import logger from '../services/logger_service.js';
import { redis } from '../configs/redis.js';
import seedrandom from 'seedrandom';

const conversations = JSON.parse(readFileSync('utils/arof/chat.json'));
const giveaways = JSON.parse(readFileSync('utils/arof/thr.json'));
dotenv.config();

const preventMentions = ['@here', '@everyone', 'REPLY'];

// Random number generator
const rng = seedrandom();

const sendGiveawayDM = async (userId, giveawayUrl, client) => {
  try {
    const user = await client.users.fetch(userId);
    await user.send(`Selamat! Kamu mendapatkan TeHaEr tahun ini. Silakan klaim hadiahmu di ${giveawayUrl}`);
    // Set the giveaway data in redis with an expiration time of 24 hours
    await redis.set(`giveaway:${userId}`, 'claimed', 'EX', 24 * 60 * 60);

    // If num of users who got the giveaway has reached the limit by check in redis data
    // , set the giveaway as inactive
    const numOfUsersGotGiveaway = await redis.incr('giveaway:numOfUsers');
    if (numOfUsersGotGiveaway >= giveaways[0].numOfUsers) {
      giveaways[0].isActive = false;
      // remove the num of users who got the giveaway in redis
      await redis.del('giveaway:numOfUsers');
      // update the status of giveaway in thr.json file
      const updatedGiveaways = JSON.stringify(giveaways, null, 2);
      await fs.promises.writeFile('utils/arof/thr.json', updatedGiveaways);
      // Send to the channel that user mentioned this bot
      const channel = await client.channels.fetch(process.env.AKASHIC_CHANNEL_ID);
      await channel.send('Bagi-bagi THR sudah berakhir karena kuota sudah terpenuhi!');
    }    
  } catch (err) {
    console.error('Error sending giveaway DM:', err);
    // logger.error('Error sending giveaway DM:', err);
  }
}

// Handle special giveaway and send the url using dm to the user 
// if the giveaway is active and the user is eligible to join
const handleGiveaway = async (message) => {
  // Chech user has already got the giveaway by find the data in redis
  const isUserGotGiveaway = await redis.get(`giveaway:${message.author.id}`);
  if (isUserGotGiveaway) {
    return;
  }

  const isUserLucky = rng() < giveaways[0].probability ? 1 : 0;
  console.log('User is lucky:', isUserLucky);
  if (isUserLucky) {
    await sendGiveawayDM(message.author.id, giveaways[0].giveawayUrl, message.client);
  }
}

export default {
  name: 'messageCreate',
  once: false,
  async execute(message, client) {
    try {
      if (
        message.guild.id === process.env.AKASHIC_SERVER_ID &&
        message.content.includes(`<@${client.user.id}>`)
      ) {
        if (message.author.bot) return false;
        if (preventMentions.includes(message.content)) return false;

        //logger.info(`${message.author.username} mentions Me`);

        // Get responses from chat dataset
        const content = message.content.toLowerCase();

        if (content === `<@${client.user.id}>`) {
          const conversation = conversations.find(
              (conversation) => conversation.option === 'mention',
          );
          const responseLength = conversation.response.length;
          const response =
            conversation.response[Math.floor(Math.random() * responseLength)];

          if (response.includes('Gohan')) {
            const gohanResponse = await message.reply(response);
            const conversation = conversations.find(
                (conversation) => conversation.option === 'mention gohan',
            );
            setTimeout(async () => {
              const indexResponse = Math.floor(Math.random() * 2);
              const response = conversation.response[indexResponse];
              await gohanResponse.reply(response);
              if (indexResponse === 0) {
                const guild = client.guilds.cache.get(process.env.AKASHIC_SERVER_ID);
                const member = guild.members.cache.get(message.author.id);
                if (!member.roles.cache.has(process.env.AKASHIC_PENGASUH_ROLE_ID)) {
                  member.timeout(60_000);
                }
                if (giveaways[0].isActive) {
                  await sendGiveawayDM(message.author.id, giveaways[0].giveawayUrl, client);
                }
                return;
              }
            }, 3000);
          }
          else {
            await message.reply(response.replace('USERID', message.author.id));
          }

          if (giveaways[0].isActive) {
            console.log("Executed");
            await handleGiveaway(message);
          }
          return;
        } else {
          const conversation = conversations.find((conversation) =>
            conversation.utterance.find((utterance) =>
              content.includes(utterance),
            ),
          );

          if (conversation === undefined) {
            return await message.reply('Maaf, ATRI masih belum mengerti');
          } else if (conversation.hasOwnProperty('option')) {
            if (conversation.option === 'atri birthday') {
              const currentDate = new Date();
              if (currentDate.getMonth() === 7 && currentDate.getDay() === 28) {
                return await message.channel.send(
                    conversation.response.replace('USERID', message.author.id),
                );
              } else {
                return await message.channel.send(
                    'Ini bukan tanggal ulang tahunku...',
                );
              }
            } else if (
              ['morning greeting', 'night greeting'].includes(
                  conversation.option,
              )
            ) {
              const currentUTCDate = new Date();
              const currentDate = new Date(
                  currentUTCDate.toLocaleString('en-US', {
                    timeZone: 'Asia/Jakarta',
                  }),
              );
              if (
                conversation.option === 'morning greeting' &&
                currentDate.getHours() <= 10
              ) {
                if (message.author.id === process.env.REI_ID) {
                  return await message.reply(conversation.response[1]);
                }
                return await message.reply(
                    conversation.response[0].repeat(
                        'USERID', message.author.id,
                    ),
                );
              } else if (
                conversation.option === 'night greeting' &&
                currentDate.getHours() >= 19
              ) {
                if (message.author.id === process.env.REI_ID) {
                  await message.reply(
                      conversation.response[1].message.replace(
                          'REI',
                          message.author.id,
                      ),
                  );
                  return await message.channel.send(
                      conversation.response[1].embed,
                  );
                } else if (message.author.id === process.env.MOON_ID) {
                  await message.reply(
                      conversation.response[2].message.replace(
                          'MOON',
                          message.author.id,
                      ),
                  );
                  return await message.channel.send(
                      conversation.response[2].embed,
                  );
                }
                await message.reply(
                    conversation.response[0].message.replace(
                        'USERID',
                        message.author.id,
                    ),
                );
                return await message.channel.send(
                    conversation.response[0].embed,
                );
              } else {
                const responses = conversations.find((conversation) =>
                  conversation.option === 'invalid greeting').response;

                for (const response of responses) {
                  if (currentDate.getHours() <= response.maxHour) {
                    return await message.reply(
                        response.response.replace('USERID', message.author.id),
                    );
                  }
                }
              }
            }
          } else {
            return await message.reply(conversation.response);
          }
        }
      }
    } catch (err) {
      console.error(err);
      // logger.error(err);
    }
  },
};
