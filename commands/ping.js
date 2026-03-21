import { SlashCommandBuilder } from '@discordjs/builders';

export default {
	data: new SlashCommandBuilder()
		.setName('ping')
		.setDescription('Check ATRI response with pong reply')
        .setDMPermission(false),
	async execute(interaction) {
		await interaction.reply('Kyaa~!');
	},
};