
export const COMMON_DTS = `
  type Direction = 'up' | 'down' | 'left' | 'right';
  
  // Allow strings OR the enum usage
  type RoomTypeId = 'buffer' | 'engine' | 'hallway' | 'void' | 'wall' | 'storage' | 'quarters' | 'lab' | 'mining';
  type BuildingTypeId = 'SMELTERY' | 'ASSEMBLER' | 'CONVEYOR' | 'CHEST' | 'LAB';

  enum ItemType {
    IRON = 'IRON',
    GOLD = 'GOLD',
    ICE = 'ICE',
    TRASH = 'TRASH',
    COPPER = 'COPPER',
    CARBONITE = 'CARBONITE',
    CHEST = 'CHEST',
    IRON_INGOT = 'IRON_INGOT',
    COPPER_INGOT = 'COPPER_INGOT',
    WIRE = 'WIRE',
    GEAR = 'GEAR',
    MICRO_SCHEME = 'MICRO_SCHEME'
  }

  enum BuildingType {
    SMELTERY = 'SMELTERY',
    ASSEMBLER = 'ASSEMBLER',
    CONVEYOR = 'CONVEYOR',
    CHEST = 'CHEST',
    LAB = 'LAB'
  }

  enum RoomType {
    BUFFER = 'buffer',
    ENGINE = 'engine',
    HALLWAY = 'hallway',
    STORAGE = 'storage',
    QUARTERS = 'quarters',
    LAB = 'lab',
    MINING = 'mining',
    VOID = 'void',
    WALL = 'wall',
    SECTOR_0 = 'hallway',
    SECTOR_1 = 'storage',
    SECTOR_2 = 'quarters',
    SECTOR_3 = 'mining',
    SECTOR_4 = 'lab'
  }

  interface Item {
    type: string;
  }

  interface TileInfo {
    type: RoomTypeId;
    items: Item[];
  }

  interface InspectResult {
    up: TileInfo;
    down: TileInfo;
    left: TileInfo;
    right: TileInfo;
  }

  interface SearchResult {
    room: RoomTypeId;
    col: number;
    row: number;
    x: number;
    y: number;
    count: number;
  }

  interface RoomsAPI {
    buffer: { width: number, height: number, maxStack: number, totalItems: number };
    engine?: { width: number, height: number, maxStack: number, totalItems: number, fuel: number, maxFuel: number };
    hallway?: { width: number, height: number };
    inspect(roomName: string): TileInfo[][];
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

  interface BotAPI {
    readonly x: number;
    readonly y: number;
    readonly tile: { x: number; y: number };
    readonly room: RoomTypeId;
    readonly carry: number;
    readonly capacity: number;
    readonly id: string;
    
    hasItem(): boolean;
    move(dir: Direction): Promise<void>;
    take(): Promise<void>;
    drop(): Promise<void>;
    takeOne(indexOrItem: number | Item): Promise<void>;
    dropOne(): Promise<void>;
    
    /**
     * [New Recruit Only]
     * Selectively picks up items of a specific type from the current tile.
     */
    pick(type: ItemType, count?: number): Promise<void>;
    
    /**
     * [New Recruit Only]
     * Fully automates finding, fetching, and returning items to the current location.
     * @param type The ResourceType to fetch.
     * @param count The TOTAL amount of items to deliver.
     */
    bring(type: ItemType, count?: number): Promise<void>;
    
    /**
     * [New Recruit Only]
     * Travels to a specific tile coordinate.
     * Use Ctrl+Click on a tile in the game view to insert its coordinates.
     */
    goTo(tile: { x: number, y: number }): Promise<void>;

    peekTile(): Item[];
    inspect(): InspectResult;
    check(): { type: RoomTypeId, items: string[] } | null;
    canMove(dir: Direction): boolean;
    getGridPos(): { room: RoomTypeId, col: number, row: number } | null;
    findItems(type: ItemType): SearchResult[];
    
    wait(ms: number): Promise<void>;
    waitFor(condition: () => boolean): Promise<void>;

    build(buildingType: BuildingTypeId | BuildingType, options?: { direction?: Direction }): Promise<void>;
    
    /**
     * Advanced Search Algorithm (Requires 52% Fuel)
     * Finds nearest item, travels to it, picks it up, and returns to start.
     */
    search(type: ItemType, count?: number): Promise<void>;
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
  declare var rooms: RoomsAPI;
`;

// Global Lib gets everything so helper functions can reference any system
export const GLOBAL_LIB_DTS = `
  ${COMMON_DTS}

  // --- BOT TYPES ---
  interface BotAPI {
    readonly x: number;
    readonly y: number;
    readonly tile: { x: number; y: number };
    readonly room: RoomTypeId;
    readonly carry: number;
    readonly capacity: number;
    readonly id: string;
    
    hasItem(): boolean;
    move(dir: Direction): Promise<void>;
    take(): Promise<void>;
    drop(): Promise<void>;
    takeOne(indexOrItem: number | Item): Promise<void>;
    dropOne(): Promise<void>;
    pick(type: ItemType, count?: number): Promise<void>;
    bring(type: ItemType, count?: number): Promise<void>;
    goTo(tile: { x: number, y: number }): Promise<void>;
    peekTile(): Item[];
    inspect(): InspectResult;
    check(): { type: RoomTypeId, items: string[] } | null;
    canMove(dir: Direction): boolean;
    getGridPos(): { room: RoomTypeId, col: number, row: number } | null;
    findItems(type: ItemType): SearchResult[];
    
    wait(ms: number): Promise<void>;
    waitFor(condition: () => boolean): Promise<void>;

    build(buildingType: BuildingTypeId | BuildingType, options?: { direction?: Direction }): Promise<void>;
    search(type: ItemType, count?: number): Promise<void>;
  }

  // --- MANIPULATOR TYPES ---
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

  // Declare all potential globals
  declare var bot: BotAPI;
  declare var rooms: RoomsAPI;
  declare var manipulator: ManipulatorAPI;
`;
