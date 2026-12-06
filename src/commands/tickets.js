const {
  SlashCommandBuilder,
  ChannelType,
  PermissionFlagsBits
} = require("discord.js");
const {buildTicketPanelPayload} = require("../lib/tickets");

module.exports = [
  {
    data: new SlashCommandBuilder()
      .setName("ticketpanel")
      .setDescription("Post the Online Support ticket panel.")
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
      .addChannelOption(option =>
        option
          .setName("channel")
          .setDescription("Channel where the support panel should be posted")
          .addChannelTypes(ChannelType.GuildText)
          .setRequired(true)
      ),
    async execute(interaction) {
      const channel = interaction.options.getChannel("channel", true);
      const permissions = channel.permissionsFor(interaction.guild.members.me);
      if (!permissions?.has(PermissionFlagsBits.SendMessages) ||
          !permissions?.has(PermissionFlagsBits.EmbedLinks)) {
        throw new Error("I need Send Messages and Embed Links permissions in " + channel + ".");
      }

      await channel.send(buildTicketPanelPayload());
      await interaction.reply({
        content:"The Online Support ticket panel has been posted in " + channel + ".",
        ephemeral:true
      });
    }
  }
];
