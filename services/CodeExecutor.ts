
import { Bot, ResourceType } from '../types';

/**
 * Executes user code safely within a Function constructor.
 * Captures performance metrics to determine game efficiency.
 */
export class CodeExecutor {
  
  private static serialize(arg: any): string {
    if (typeof arg === 'object') {
      try {
        return JSON.stringify(arg, null, 2);
      } catch (e) {
        return '[Circular/Unserializable]';
      }
    }
    return String(arg);
  }

  static async executeManipulatorAsync(
    code: string,
    globalCode: string,
    manipulatorCtx: any,
    logError: (msg: string) => void,
    logUser: (msg: string) => void
  ): Promise<boolean> {
    try {
      const fnBody = `"use strict";\n${globalCode}\n${code}`;
      
      const AsyncFunction = Object.getPrototypeOf(async function(){}).constructor;
      
      const func = new AsyncFunction(
        'manipulator', 
        'console',
        'ItemType', // Inject constants
        'window', 
        'document', 
        'alert', 
        'prompt', 
        'confirm',
        'fetch',
        fnBody
      );

      const safeConsole = {
        log: (...args: any[]) => logUser(args.map(CodeExecutor.serialize).join(' ')),
        error: (...args: any[]) => logError(args.map(CodeExecutor.serialize).join(' ')),
        warn: (...args: any[]) => logUser('WARN: ' + args.map(CodeExecutor.serialize).join(' ')),
        info: (...args: any[]) => logUser(args.map(CodeExecutor.serialize).join(' ')),
      };

      await func(manipulatorCtx, safeConsole, ResourceType, undefined, undefined, undefined, undefined, undefined, undefined);
      return true;

    } catch (e: any) {
      if (e === 'EXIT_THREAD') return true;
      // FIX: Handle string throws (from Promise.reject) correctly
      const msg = e instanceof Error ? e.message : String(e);
      logError(msg);
      return false;
    }
  }

  static async executeBotAsync(
    bot: Bot,
    globalCode: string,
    botCtx: any,
    roomsCtx: any,
    logError: (msg: string) => void,
    logUser: (msg: string) => void
  ): Promise<{ time: number, success: boolean }> {
    const start = performance.now();
    
    try {
      let codeToRun = bot.code;

      // STANDARD FORMATTING for Stack Traces
      const fnBody = `"use strict";\n${globalCode}\n${codeToRun}`;

      // Use AsyncFunction constructor
      const AsyncFunction = Object.getPrototypeOf(async function(){}).constructor;

      const func = new AsyncFunction(
        'bot', 
        'rooms',
        'console', 
        'ItemType', // Inject Constants
        'window', 
        'document', 
        'alert', 
        'prompt',
        'confirm',
        'fetch', 
        fnBody
      );

      const safeConsole = {
        log: (...args: any[]) => logUser(args.map(CodeExecutor.serialize).join(' ')),
        error: (...args: any[]) => logError(args.map(CodeExecutor.serialize).join(' ')),
        warn: (...args: any[]) => logUser('WARN: ' + args.map(CodeExecutor.serialize).join(' ')),
        info: (...args: any[]) => logUser(args.map(CodeExecutor.serialize).join(' ')),
      };

      await func(botCtx, roomsCtx, safeConsole, ResourceType, undefined, undefined, undefined, undefined, undefined, undefined);

    } catch (e: any) {
      if (e === 'EXIT_THREAD') {
          // Intentional stop
          return { time: 0, success: true };
      }
      
      // FIX: Handle string throws correctly
      const msg = e instanceof Error ? e.message : String(e);
      logError(msg);
      return { time: 0, success: false };
    }

    const end = performance.now();
    return { time: end - start, success: true };
  }
}
