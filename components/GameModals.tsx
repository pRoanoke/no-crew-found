
import React, { useEffect, useState } from 'react';
import { GameEngine } from '../services/GameEngine';
import { ModalType } from '../types';

import DifficultySelectModal from './modals/DifficultySelectModal';
import SystemBootModal from './modals/SystemBootModal';
import GeneratorDiagnosticModal from './modals/GeneratorDiagnosticModal';
import SettingsModal from './modals/SettingsModal';
import PauseMenuModal from './modals/PauseMenuModal';
import GridInspectorModal from './modals/GridInspectorModal';
import BotInspectorModal from './modals/BotInspectorModal';
import StoryModal from './modals/StoryModal';

interface GameModalsProps {
  modalType: ModalType;
  engine: GameEngine;
  selectedStorageIndex: number | null;
  selectedGridType?: 'buffer'|'engine'|'hallway'|'storage'|'quarters'|'lab'|'mining';
  selectedBotId?: string | null;
  onClose: () => void;
  onOpenModal: (type: ModalType) => void;
  onResume?: () => void;
  settings?: { music: number; sfx: number; interfaceSize: number };
  onSettingChange?: (type: 'music'|'sfx'|'interfaceSize', val: number) => void;
}

const GameModals: React.FC<GameModalsProps> = ({ 
    modalType, 
    engine, 
    selectedStorageIndex, 
    selectedGridType, 
    selectedBotId, 
    onClose, 
    onOpenModal, 
    onResume, 
    settings, 
    onSettingChange 
}) => {
  const [, setTick] = useState(0);

  // Maintain a tick for live updates in modals (e.g. Inspector views)
  useEffect(() => {
    if (modalType !== 'NONE') {
      const interval = setInterval(() => setTick(t => t + 1), 500);
      return () => clearInterval(interval);
    }
  }, [modalType]);

  if (modalType === 'NONE') return null;

  const handleStoryClose = () => {
      engine.setPaused(false);
      onClose();
  };

  switch (modalType) {
      case 'DIFFICULTY_SELECT':
          return <DifficultySelectModal engine={engine} onOpenModal={onOpenModal} />;
      
      case 'SYSTEM_BOOT':
          return <SystemBootModal engine={engine} onClose={onClose} />;
      
      case 'GENERATOR_DIAGNOSTIC':
          return <GeneratorDiagnosticModal engine={engine} onClose={onClose} />;
      
      case 'SETTINGS':
          return <SettingsModal onClose={onClose} settings={settings} onSettingChange={onSettingChange} />;
      
      case 'PAUSE_MENU':
          return <PauseMenuModal engine={engine} onClose={onClose} onResume={onResume} onOpenModal={onOpenModal} />;
      
      case 'BUFFER_MANAGE':
      case 'ENGINE_MANAGE':
      case 'STORAGE_MANAGE':
          return (
            <GridInspectorModal 
                engine={engine} 
                modalType={modalType} 
                selectedGridType={selectedGridType} 
                selectedStorageIndex={selectedStorageIndex} 
                onClose={onClose} 
            />
          );

      case 'BOT_INSPECT':
          if (selectedBotId) {
            return <BotInspectorModal engine={engine} selectedBotId={selectedBotId} onClose={onClose} />;
          }
          return null;

      case 'STORAGE_UNLOCKED':
          return <StoryModal modalType={modalType} onClose={handleStoryClose} />;
      
      default:
          return null;
  }
};

export default GameModals;
