const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const { addWarning } = require("../lib/storage");
const { EPHEMERAL, replyV2 } = require("../lib/components-v2");

const commands = [
  {
    data: new SlashCommandBuilder()
      .setName("kick").setDescription("Kick a member from the server.")
      .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
      .addUserOption(o => o.setName("user").setDescription("Member to kick").setRequired(true))
      .addStringOption(o => o.setName("reason").setDescription("Reason for the kick").setMaxLength(500)),
    async execute(interaction) {
      const user = interaction.options.getUser("user", true);
      const member = await interaction.guild.members.fetch(user.id).catch(() => null);
      const reason = interaction.options.getString("reason") || "No reason provided";
      if (!member) return replyV2(interaction, "That member is not in this server.");
      if (!member.kickable) return replyV2(interaction, "I cannot kick that member. Check my role position and permissions.");
      await interaction.deferReply({ flags: EPHEMERAL });
      await member.kick(reason + " | Moderator: " + interaction.user.tag);
      await replyV2(interaction, "## 👢 Member kicked\n**User:** " + user.tag + "\n**Reason:** " + reason);
    }
  },
  {
    data: new SlashCommandBuilder()
      .setName("ban").setDescription("Ban a member from the server.")
      .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
      .addUserOption(o => o.setName("user").setDescription("Member to ban").setRequired(true))
      .addStringOption(o => o.setName("reason").setDescription("Reason for the ban").setMaxLength(500)),
    async execute(interaction) {
      const user = interaction.options.getUser("user", true);
      const member = await interaction.guild.members.fetch(user.id).catch(() => null);
      const reason = interaction.options.getString("reason") || "No reason provided";
      if (member && !member.bannable) return replyV2(interaction, "I cannot ban that member. Check my role position and permissions.");
      await interaction.deferReply({ flags: EPHEMERAL });
      await interaction.guild.members.ban(user.id, { reason: reason + " | Moderator: " + interaction.user.tag });
      await replyV2(interaction, "## 🔨 Member banned\n**User:** " + user.tag + "\n**Reason:** " + reason);
    }
  },
  {
    data: new SlashCommandBuilder()
      .setName("timeout").setDescription("Timeout a member.")
      .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
      .addUserOption(o => o.setName("user").setDescription("Member to timeout").setRequired(true))
      .addIntegerOption(o => o.setName("minutes").setDescription("Duration in minutes (1–40320)").setRequired(true).setMinValue(1).setMaxValue(40320))
      .addStringOption(o => o.setName("reason").setDescription("Reason for timeout").setMaxLength(500)),
    async execute(interaction) {
      const user = interaction.options.getUser("user", true);
      const member = await interaction.guild.members.fetch(user.id).catch(() => null);
      const minutes = interaction.options.getInteger("minutes", true);
      const reason = interaction.options.getString("reason") || "No reason provided";
      if (!member) return replyV2(interaction, "That member is not in this server.");
      if (!member.moderatable) return replyV2(interaction, "I cannot timeout that member. Check role hierarchy and permissions.");
      await interaction.deferReply({ flags: EPHEMERAL });
      await member.timeout(minutes * 60 * 1000, reason + " | Moderator: " + interaction.user.tag);
      await replyV2(interaction, "## ⏱️ Member timed out\n**User:** " + user.tag + "\n**Duration:** " + minutes + " minute(s)\n**Reason:** " + reason);
    }
  },
  {
    data: new SlashCommandBuilder()
      .setName("warn").setDescription("Record a warning for a member.")
      .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
      .addUserOption(o => o.setName("user").setDescription("Member to warn").setRequired(true))
      .addStringOption(o => o.setName("reason").setDescription("Reason for warning").setRequired(true).setMaxLength(500)),
    async execute(interaction) {
      const user = interaction.options.getUser("user", true);
      const reason = interaction.options.getString("reason", true);
      await interaction.deferReply({ flags: EPHEMERAL });
      const warnings = addWarning(interaction.guildId, user.id, {
        reason,
        moderatorId: interaction.user.id,
        createdAt: new Date().toISOString()
      });
      await replyV2(
        interaction,
        "## ⚠️ Warning recorded\n**User:** " + user.tag + "\n**Total warnings:** " + warnings.length + "\n**Reason:** " + reason
      );
    }
  },
  {
    data: new SlashCommandBuilder()
      .setName("purge").setDescription("Delete between 1 and 100 recent messages.")
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
      .addIntegerOption(o => o.setName("amount").setDescription("Number of messages to delete").setRequired(true).setMinValue(1).setMaxValue(100)),
    async execute(interaction) {
      const amount = interaction.options.getInteger("amount", true);
      await interaction.deferReply({ flags: EPHEMERAL });
      const deleted = await interaction.channel.bulkDelete(amount, true);
      await replyV2(
        interaction,
        "## 🧹 Messages deleted\nDeleted **" + deleted.size + "** message(s). Messages older than 14 days cannot be bulk-deleted."
      );
    }
  }
];

module.exports = commands;
