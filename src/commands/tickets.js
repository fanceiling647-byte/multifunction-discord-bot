const {
  SlashCommandBuilder,
  ChannelType,
  PermissionFlagsBits
} = require("discord.js");
const {
  buildTicketPanelPayload,
  ticketMessage
} = require("../lib/tickets");

function containsTicketSelect(components = []) {
  return components.some(component => {
    const customId = component.customId || component.custom_id;
    if (customId === "ticket:select") return true;
    return containsTicketSelect(component.components || []);
  });
}

module.exports = [
  {
    data: new SlashCommandBuilder()
      .setName("ticketpanel")
      .setDescription("Post or update the Online Support ticket panel.")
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

      const recentMessages = await channel.messages.fetch({ limit: 100 });
      const existingPanel = recentMessages.find(message =>
        message.author.id === interaction.client.user.id &&
        message.flags?.has?.(1 << 15) &&
        containsTicketSelect(message.components || [])
      );

      if (existingPanel) {
        await existingPanel.edit(buildTicketPanelPayload());
        await interaction.reply(ticketMessage(
          "The existing Online Support panel has been updated in " + channel + ".",
          true
        ));
        return;
      }

      await channel.send(buildTicketPanelPayload());
      await interaction.reply(ticketMessage(
        "The Online Support ticket panel has been posted in " + channel + ".",
        true
      ));
    }
  }
];
