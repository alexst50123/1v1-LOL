// Shop catalogue. Pure data (no three.js) so the menu can read it without loading the 3D engine.
export const RARITY = {
  comum: { label: 'Comum', color: '#9aa9b8', from: '#5d6b7a', to: '#2b3440' },
  raro: { label: 'Raro', color: '#4cb4ff', from: '#1f78d1', to: '#0c2f5c' },
  epico: { label: 'Épico', color: '#c77dff', from: '#8a3ed6', to: '#2c0f4f' },
  lendario: { label: 'Lendário', color: '#ffc23d', from: '#e5891a', to: '#5c2a06' },
};

// head: hair | cap | bandana | helmet | mask | dino | robot | crest
export const SKINS = [
  { id: 'recruta', name: 'Recruta', rarity: 'comum', price: 0, desc: 'Casaco laranja e óculos de proteção.',
    skin: '#f0c08a', top: '#ff8a3d', pants: '#2f3b4c', boots: '#5a3b22', gloves: '#3a2a20', accent: '#ffd166', head: 'hair', hair: '#6b3f22', goggles: '#7fe3ff', pack: '#6b7d3a' },
  { id: 'patrulha', name: 'Patrulha', rarity: 'comum', price: 100, desc: 'Camuflado verde e boné.',
    skin: '#c88a5a', top: '#4d8a4a', pants: '#3e4a2e', boots: '#2a2a22', gloves: '#2f3b26', accent: '#c4d97a', head: 'cap', hair: '#2a1a10', hat: '#335c34', pack: '#5c6b3a' },
  { id: 'coral', name: 'Capitã Coral', rarity: 'raro', price: 300, desc: 'Lenço vermelho e botas de marinheira.',
    skin: '#e8b48c', top: '#e8505b', pants: '#f3e3c3', boots: '#3b2418', gloves: '#f3e3c3', accent: '#ffd166', head: 'bandana', hair: '#2b1a12', hat: '#d7263d' },
  { id: 'sombra', name: 'Sombra', rarity: 'raro', price: 350, desc: 'Ninja silencioso com cachecol carmim.',
    skin: '#e2b08a', top: '#1c2238', pants: '#151a2c', boots: '#0d1020', gloves: '#0d1020', accent: '#e5383b', head: 'mask', hair: '#1c2238', pack: null },
  { id: 'ciber', name: 'Cibernauta', rarity: 'epico', price: 600, desc: 'Fato tático com riscas de néon.',
    skin: '#d9a27a', top: '#161b2b', pants: '#10131f', boots: '#0b0e17', gloves: '#0b0e17', accent: '#22e5ff', glow: true, head: 'helmet', hat: '#1d2336', visor: '#22e5ff', pack: '#1d2336' },
  { id: 'astro', name: 'Astronauta', rarity: 'epico', price: 650, desc: 'Fato espacial com viseira dourada.',
    skin: '#f0c08a', top: '#eef3f8', pants: '#dfe6ee', boots: '#9aa6b3', gloves: '#ff8a3d', accent: '#ff8a3d', head: 'helmet', hat: '#f6f9fc', visor: '#ffbf3d', pack: '#d0d8e2' },
  { id: 'rex', name: 'Rex', rarity: 'epico', price: 700, desc: 'Fato de dinossauro com espinhos.',
    skin: '#f0c08a', top: '#43b05c', pants: '#2f8a45', boots: '#2f8a45', gloves: '#43b05c', accent: '#f6e27a', head: 'dino', hat: '#43b05c', pack: null },
  { id: 'r7', name: 'Unidade R-7', rarity: 'epico', price: 750, desc: 'Robô de combate com antena.',
    skin: '#9aa5b4', top: '#6b4fd8', pants: '#3a3f4f', boots: '#262a36', gloves: '#9aa5b4', accent: '#ffe066', glow: true, head: 'robot', hat: '#9aa5b4', visor: '#ffe066', pack: '#3a3f4f' },
  { id: 'magma', name: 'Magma', rarity: 'lendario', price: 1200, desc: 'Armadura vulcânica que brilha no escuro.',
    skin: '#3a2a2a', top: '#241a1a', pants: '#1a1212', boots: '#120c0c', gloves: '#120c0c', accent: '#ff6a1a', glow: true, head: 'helmet', hat: '#2a1d1d', visor: '#ff6a1a', pack: '#2a1d1d' },
  { id: 'aurora', name: 'Aurora', rarity: 'lendario', price: 1500, desc: 'Armadura dourada com crista luminosa.',
    skin: '#f0c08a', top: '#f6f1e3', pants: '#e0c36a', boots: '#b8913a', gloves: '#e0c36a', accent: '#ffd23d', glow: true, head: 'crest', hat: '#ffd23d', visor: '#9ff3ff', pack: '#e0c36a' },
];

export const TRAILS = [
  { id: 'b0', name: 'Rasto amarelo', color: '#ffd43b', price: 0 },
  { id: 'b1', name: 'Rasto ciano', color: '#22d3ee', price: 60 },
  { id: 'b2', name: 'Rasto vermelho', color: '#ff6b6b', price: 60 },
  { id: 'b3', name: 'Rasto branco', color: '#ffffff', price: 120 },
  { id: 'b4', name: 'Rasto lima', color: '#a9e34b', price: 120 },
  { id: 'b5', name: 'Rasto violeta', color: '#c77dff', price: 200 },
];

export const getSkin = id => SKINS.find(skin => skin.id === id) || SKINS[0];
export const getTrail = id => TRAILS.find(trail => trail.id === id) || TRAILS[0];
