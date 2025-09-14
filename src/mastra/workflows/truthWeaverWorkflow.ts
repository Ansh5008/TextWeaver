import { createWorkflow, createStep } from "../inngest";
import { z } from "zod";
import { truthWeaverAgent } from "../agents/truthWeaverAgent";
import { getClient } from "../../triggers/slackTriggers";

const step1 = createStep({
  id: "use-truth-weaver-agent",
  description: "Call the Truth Weaver AI Detective agent to analyze testimony transcripts",
  inputSchema: z.object({
    message: z.string(),
    threadId: z.string(),
  }),
  outputSchema: z.object({
    response: z.string(),
    message: z.string()
  }),
  execute: async ({ inputData, mastra }) => {
    const logger = mastra?.getLogger();
    logger?.info('🔧 [Truth Weaver Workflow] Step 1 - Using agent', { 
      threadId: inputData.threadId 
    });

    const { message, threadId } = inputData;

    // Extract the actual user message from the Slack payload
    let userMessage = message;
    try {
      const slackPayload = JSON.parse(message);
      userMessage = slackPayload?.event?.text || message;
      logger?.info('📝 [Truth Weaver Workflow] Parsed Slack message', { 
        originalMessage: message,
        extractedText: userMessage 
      });
    } catch (error) {
      // If parsing fails, use the original message
      logger?.info('📝 [Truth Weaver Workflow] Using raw message', { userMessage });
    }

    const { text } = await truthWeaverAgent.generate([
      { role: "user", content: userMessage }
    ], {
      resourceId: "truth-weaver-bot",
      threadId,
      maxSteps: 5,
    });

    logger?.info('✅ [Truth Weaver Workflow] Agent response generated', { 
      responseLength: text.length,
      threadId 
    });

    return { response: text, message };
  }
});

const step2 = createStep({
  id: "send-slack-reply",
  description: "Send the Truth Weaver agent's response back to Slack",
  inputSchema: z.object({
    response: z.string(),
    message: z.string(),
  }),
  outputSchema: z.object({
    sent: z.boolean()
  }),
  execute: async ({ inputData, mastra }) => {
    const logger = mastra?.getLogger();
    logger?.info('🔧 [Truth Weaver Workflow] Step 2 - Sending Slack reply');

    const { response, message } = inputData;

    try {
      const slackPayload = JSON.parse(message);
      const { slack } = await getClient();
      
      const channel = slackPayload?.event?.channel;
      const threadTs = slackPayload?.event?.thread_ts || slackPayload?.event?.ts;

      if (!channel) {
        logger?.error('❌ [Truth Weaver Workflow] No channel found in payload');
        return { sent: false };
      }

      await slack.chat.postMessage({
        channel,
        text: response,
        thread_ts: threadTs,
      });

      logger?.info('✅ [Truth Weaver Workflow] Message sent to Slack', { 
        channel,
        threadTs,
        responseLength: response.length 
      });

      return { sent: true };
    } catch (error) {
      logger?.error('❌ [Truth Weaver Workflow] Failed to send Slack message', { 
        error: error instanceof Error ? error.message : String(error)
      });
      return { sent: false };
    }
  }
});

export const truthWeaverWorkflow = createWorkflow({
  id: "truth-weaver-workflow",
  description: 'Truth Weaver AI Detective workflow for analyzing testimony transcripts in Slack',
  inputSchema: z.object({
    message: z.string(),
    threadId: z.string(),
  }),
  outputSchema: z.object({
    sent: z.boolean()
  })
})
  .then(step1)
  .then(step2)
  .commit();