const {
  SlashCommandBuilder,
  ChannelType,
  PermissionFlagsBits
} = require("discord.js");
const {buildTicketPanelPayload,ticketMessage} = require("../lib/tickets");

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
      if (!permissions?.has(PermissionFlagsBits.SendMessages)) {
        throw new Error("I need Send Messages permission in " + channel + ".");
      }

      await channel.send(buildTicketPanelPayload());
      await interaction.reply(ticketMessage(
        "The Online Support ticket panel has been posted in " + channel + ".",
        true
      ));
    }
  }
];
