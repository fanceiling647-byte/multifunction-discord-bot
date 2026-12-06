const {
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags
} = require("discord.js");

const COMPONENTS_V2 = MessageFlags.IsComponentsV2 ?? (1 << 15);
const EPHEMERAL = MessageFlags.Ephemeral ?? 64;

function splitText(value, limit = 3900) {
  const text = String(value ?? "");
  const chunks = [];
  let current = "";

  for (const sourceLine of text.split("\n")) {
    let line = sourceLine;
    while (line.length > limit) {
      if (current) chunks.push(current);
      current = "";
      chunks.push(line.slice(0, limit));
      line = line.slice(limit);
    }

    const candidate = current ? current + "\n" + line : line;
    if (candidate.length > limit) {
      if (current) chunks.push(current);
      current = line;
    } else {
      current = candidate;
    }
  }

  if (current || chunks.length === 0) chunks.push(current || " ");
  return chunks;
}

function createContainer(text, actionRows = []) {
  const container = new ContainerBuilder();

  for (const chunk of splitText(text)) {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(chunk));
  }

  for (const row of actionRows) {
    container.addActionRowComponents(row);
  }

  return container;
}

function createPayload(text, options = {}) {
  const {
    ephemeral = false,
    actionRows = [],
    allowedMentions = { parse: [] },
    files
  } = options;

  const payload = {
    components: [createContainer(text, actionRows)],
    flags: COMPONENTS_V2 | (ephemeral ? EPHEMERAL : 0),
    allowedMentions
  };

  if (files) payload.files = files;
  return payload;
}

/**
 * A single-acknowledgement helper. It edits a deferred response, replies to an
 * unacknowledged interaction, and deliberately does nothing after an existing
 * reply so callers cannot accidentally create duplicate follow-up messages.
 */
async function replyV2(interaction, text, options = {}) {
  const payload = createPayload(text, { ephemeral: true, ...options });

  if (interaction.deferred) {
    return interaction.editReply({
      components: payload.components,
      flags: COMPONENTS_V2,
      allowedMentions: payload.allowedMentions,
      ...(payload.files ? { files: payload.files } : {})
    });
  }

  if (interaction.replied) return null;
  return interaction.reply(payload);
}

async function editReplyV2(interaction, text, options = {}) {
  const payload = createPayload(text, options);
  return interaction.editReply({
    components: payload.components,
    flags: COMPONENTS_V2,
    allowedMentions: payload.allowedMentions,
    ...(payload.files ? { files: payload.files } : {})
  });
}

module.exports = {
  COMPONENTS_V2,
  EPHEMERAL,
  createContainer,
  createPayload,
  replyV2,
  editReplyV2
};
