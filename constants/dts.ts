
export const COMMON_DTS = `
  type Direction = 'up' | 'down' | 'left' | 'right';
  type RoomType = 'buffer' | 'engine' | 'hallway' | 'void' | 'wall' | 'storage' | 'quarters' | 'lab' | 'mining';
  
  enum ItemType {
    IRON = 'IRON',
    GOLD = 'GOLD',
    ICE = 'ICE',
    TRASH = 'TRASH',
    COPPER = 'COPPER',
    CARBONITE = 'CARBONITE',
    CHEST = 'CHEST',
    IRON_INGOT = 'IRON_INGOT',
    GEAR = 'GEAR'
  }

  interface Item {
    type: string;
  }

  // Explicitly Whitelist Console methods
  declare var console: {
      log(...args: any[]): void;
      warn(...args: any[]): void;
      error(...args: any[]): void;
      info(...args: any[]): void;
  };
  
  // Basic DOM globals we allow
  declare var window: any;
  declare var document: any;
  declare var alert: (msg: string) => void;
  declare var prompt: (msg: string, def?: string) => string | null;
  declare var confirm: (msg: string) => boolean;
`;

export const BOT_DTS = `
  ${COMMON_DTS}

  interface TileInfo {
    type: RoomType;
    items: Item[];
  }
  
  interface InspectResult {
    up: TileInfo;
    down: TileInfo;
    left: TileInfo;
    right: TileInfo;
  }

  interface SearchResult {
    room: RoomType;
    col: number;
    row: number;
    x: number;
    y: number;
    count: number;
  }

  interface BotAPI {
    readonly x: number;
    readonly y: number;
    readonly tile: { x: number; y: number };
    readonly room: RoomType;
    readonly carry: number;
    readonly capacity: number;
    readonly id: string;
    
    hasItem(): boolean;
    move(dir: Direction): Promise<void>;
    take(): Promise<void>;
    drop(): Promise<void>;
    takeOne(indexOrItem: number | Item): Promise<void>;
    dropOne(): Promise<void>;
    peekTile(): Item[];
    inspect(): InspectResult;
    check(): { type: RoomType, items: string[] } | null;
    canMove(dir: Direction): boolean;
    scanBuffer(): { x: number, y: number, count: number } | null;
    getGridPos(): { room: RoomType, col: number, row: number } | null;
    findItems(type: ItemType): SearchResult[];
    
    wait(ms: number): Promise<void>;
    waitFor(condition: () => boolean): Promise<void>;
  }
  
  interface RoomsAPI {
    buffer: { width: number, height: number, maxStack: number, totalItems: number };
    engine?: { width: number, height: number, maxStack: number, totalItems: number, fuel: number, maxFuel: number };
    hallway?: { width: number, height: number };
  }

  declare var bot: BotAPI;
  declare var rooms: RoomsAPI;
`;

export const MANIPULATOR_DTS = `
  ${COMMON_DTS}

  interface Resource {
    x: number;
    y: number;
    type: string;
    id: string;
  }

  interface ManipulatorAPI {
    sensor(): Resource[];
    grab(x: number, y: number): Promise<boolean>;
    grab(res: Resource): Promise<boolean>;
  }
  
  declare var manipulator: ManipulatorAPI;
`;
