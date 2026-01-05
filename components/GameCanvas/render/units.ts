
import { Bot, Manipulator, ResourceType } from '../../../types';
import { RESOURCE_COLORS } from '../../../constants';

export const drawBots = (ctx: CanvasRenderingContext2D, bots: Bot[], fuel: number, isLightningEnabled: boolean) => {
    bots.forEach(b => {
        ctx.save(); ctx.translate(b.pos.x, b.pos.y);

        // Engine Trail for Bots
        if (b.currentVelocity && (Math.abs(b.currentVelocity.x) > 0.01 || Math.abs(b.currentVelocity.y) > 0.01)) {
            const flicker = Math.random() * 0.5 + 0.5;
            ctx.save();
            ctx.rotate(Math.atan2(b.currentVelocity.y, b.currentVelocity.x));
            ctx.fillStyle = `rgba(56, 189, 248, ${0.8 * flicker})`; // Sky Blue
            ctx.beginPath();
            ctx.moveTo(-6, 0); // Start behind bot
            ctx.lineTo(-12 - (flicker * 3), -3);
            ctx.lineTo(-12 - (flicker * 3), 3);
            ctx.fill();
            ctx.restore();
        }

        // Draw Advanced Bot Sprite
        let angle = 0;
        if (b.currentVelocity && (b.currentVelocity.x !== 0 || b.currentVelocity.y !== 0)) {
            angle = Math.atan2(b.currentVelocity.y, b.currentVelocity.x);
        }
        ctx.rotate(angle);

        // High-Contrast Shadow/Glow
        ctx.shadowBlur = 15;
        ctx.shadowColor = b.active ? b.color : 'rgba(0,0,0,0.8)';

        // Bot Chassis
        ctx.fillStyle = '#f8fafc'; 
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2); 
        ctx.fill();

        // Tech Core
        ctx.shadowBlur = 0;
        ctx.fillStyle = b.active ? b.color : '#334155';
        ctx.beginPath();
        const r = 5;
        for (let i = 0; i < 8; i++) {
            const theta = (i * Math.PI * 2) / 8 - Math.PI/8;
            ctx.lineTo(Math.cos(theta) * r, Math.sin(theta) * r);
        }
        ctx.closePath();
        ctx.fill();

        // Border/Light Ring
        if (isLightningEnabled || fuel > 0) {
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(0, 0, 9, 0, Math.PI * 2); 
            ctx.stroke();
        }

        // Center Eye
        ctx.fillStyle = b.active ? '#ffffff' : '#94a3b8';
        ctx.beginPath();
        ctx.arc(0, 0, 1.5, 0, Math.PI*2);
        ctx.fill();

        // Cargo Indicator (Moved to Front to prevent visual lag effect)
        if (b.holding && b.holding.length > 0) {
            const itemType = b.holding[b.holding.length-1].type;
            ctx.fillStyle = RESOURCE_COLORS[itemType];
            ctx.strokeStyle = '#000';
            ctx.lineWidth = 1;
            ctx.beginPath();
            // Position at front (radius 8, so x=5 with width 4 overlaps slightly and sticks out)
            ctx.rect(5, -3, 4, 6);
            ctx.fill();
            ctx.stroke();
        }

        ctx.restore();
    });
};

export const drawManipulator = (ctx: CanvasRenderingContext2D, man: Manipulator, showS: boolean, isBroken: boolean) => {
    ctx.save(); 
    ctx.fillStyle = '#64748b'; 
    ctx.beginPath(); 
    ctx.arc(man.pos.x, man.pos.y, 10, 0, Math.PI*2); 
    ctx.fill(); 
    
    ctx.strokeStyle = '#cbd5e1'; 
    ctx.lineWidth = 6; 
    ctx.beginPath(); 
    ctx.moveTo(man.pos.x, man.pos.y); 
    ctx.lineTo(man.armPos.x, man.armPos.y); 
    ctx.stroke(); 
    
    ctx.translate(man.armPos.x, man.armPos.y); 
    ctx.fillStyle = '#94a3b8'; 
    ctx.fillRect(-6, -6, 12, 12); 
    
    if (man.holding) { 
        ctx.fillStyle = RESOURCE_COLORS[man.holding.type]; 
        ctx.beginPath(); 
        ctx.arc(0, -8, 4, 0, Math.PI*2); 
        ctx.fill(); 
    } 
    ctx.restore();

    // BROKEN STATE SPARKS
    if (isBroken && Math.random() > 0.8) {
        ctx.save();
        ctx.translate(man.pos.x, man.pos.y);
        ctx.strokeStyle = '#facc15'; // Yellow
        ctx.lineWidth = 2;
        ctx.beginPath();
        const angle = Math.random() * Math.PI * 2;
        const len = Math.random() * 12 + 8;
        ctx.moveTo(0,0);
        ctx.lineTo(Math.cos(angle) * len, Math.sin(angle) * len);
        ctx.stroke();
        ctx.restore();
    }

    if (showS) {
        // Visual Match for API logic: Base 6.0 + (level * 2), cell size 24.
        const r = (6.0 + man.rangeLevel * 2) * 24;
        const limit = 45 * (Math.PI / 180); // 45 degrees
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(man.pos.x, man.pos.y);
        ctx.arc(man.pos.x, man.pos.y, r, -limit, limit);
        ctx.lineTo(man.pos.x, man.pos.y); // Close shape
        ctx.stroke();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.1)';
        ctx.fill();
        ctx.restore();
    }
};
