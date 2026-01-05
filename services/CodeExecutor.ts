
import { Bot, ResourceType, BuildingType, RoomType } from '../types';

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
    roomsCtx: any, // Added roomsCtx
    logError: (msg: string) => void,
    logUser: (msg: string) => void
  ): Promise<boolean> {
    try {
      const fnBody = `"use strict";\n${globalCode}\n${code}`;
      
      const AsyncFunction = Object.getPrototypeOf(async function(){}).constructor;
      
      const func = new AsyncFunction(
        'manipulator', 
        'rooms', // Inject rooms
        'console',
        'ItemType', // Inject constants
        'BuildingType',
        'RoomType',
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

      await func(manipulatorCtx, roomsCtx, safeConsole, ResourceType, BuildingType, RoomType, undefined, undefined, undefined, undefined, undefined, undefined);
      return true;

    } catch (e: any) {
      if (e === 'EXIT_THREAD') return true;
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
      // Prioritize override code (Run Selection) over persisted code
      let codeToRun = bot.overrideCode || bot.code;

      // STANDARD FORMATTING for Stack Traces
      const fnBody = `"use strict";\n${globalCode}\n${codeToRun}`;

      // Use AsyncFunction constructor
      const AsyncFunction = Object.getPrototypeOf(async function(){}).constructor;

      const func = new AsyncFunction(
        'bot', 
        'rooms',
        'console', 
        'ItemType', // Inject Constants
        'BuildingType',
        'RoomType',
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

      await func(botCtx, roomsCtx, safeConsole, ResourceType, BuildingType, RoomType, undefined, undefined, undefined, undefined, undefined, undefined);

    } catch (e: any) {
      if (e === 'EXIT_THREAD') {
          // Intentional stop
          return { time: 0, success: true };
      }
      
      const msg = e instanceof Error ? e.message : String(e);
      logError(msg);
      return { time: 0, success: false };
    }

    const end = performance.now();
    return { time: end - start, success: true };
  }
}
