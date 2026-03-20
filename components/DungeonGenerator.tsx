
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { proceduralService } from '../services/proceduralService';
import { useTask } from '../hooks/useTask';
import { Wand2, Download, RefreshCw, Loader2 } from 'lucide-react';
import { DungeonAlgorithm, DungeonData } from '../types';

const algorithms: DungeonAlgorithm[] = ['Digger', 'Uniform', 'Rogue', 'Cellular'];
const TILE_SIZE = 10;

const NumberInput: React.FC<{ value: number; onChange: (value: number) => void; label: string; min: number; max: number; }> = ({ value, onChange, label, min, max }) => (
    <div>
        <label className="block text-sm font-medium text-gray-300 mb-2">{label}</label>
        <input
            type="number"
            value={value}
            onChange={e => onChange(Number(e.target.value))}
            min={min}
            max={max}
            className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3"
        />
    </div>
);

const DungeonGenerator: React.FC = () => {
    const { runTask, tasks } = useTask();
    const [algorithm, setAlgorithm] = useState<DungeonAlgorithm>('Digger');
    const [width, setWidth] = useState(50);
    const [height, setHeight] = useState(50);
    const [seed, setSeed] = useState('');
    const [dungeonData, setDungeonData] = useState<DungeonData | null>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const isLoading = tasks.some(t => t.name === 'Generating Dungeon' && t.status === 'running');

    const handleGenerate = useCallback(() => {
        setDungeonData(null);
        // Use the local procedural service which is synchronous and fast
        const generationLogic = async () => {
            return proceduralService.generateDungeon(algorithm, width, height, seed || Math.random().toString(36));
        };
        runTask('Generating Dungeon', generationLogic, (data) => {
            setDungeonData(data);
        });
    }, [algorithm, width, height, seed, runTask]);

    const handleRandomSeed = () => {
        setSeed(Math.random().toString(36).substring(7));
    };

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || !dungeonData) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = dungeonData.layout[0].length * TILE_SIZE;
        canvas.height = dungeonData.layout.length * TILE_SIZE;

        ctx.fillStyle = '#1f2937'; // gray-800 for walls
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = '#d1d5db'; // gray-300 for floors

        for (let y = 0; y < dungeonData.layout.length; y++) {
            for (let x = 0; x < dungeonData.layout[y].length; x++) {
                if (dungeonData.layout[y][x] === 1) {
                    ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
                }
            }
        }
    }, [dungeonData]);

    const handleExport = (format: 'png' | 'json' | 'ascii') => {
        if (!dungeonData) return;

        let data: string;
        let filename: string;

        switch (format) {
            case 'png':
                const canvas = canvasRef.current;
                if (!canvas) return;
                data = canvas.toDataURL('image/png');
                filename = `dungeon-${Date.now()}.png`;
                break;
            case 'json':
                data = `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify(dungeonData, null, 2))}`;
                filename = `dungeon-${Date.now()}.json`;
                break;
            case 'ascii':
                const ascii = dungeonData.layout.map(row => row.map(tile => (tile === 1 ? '.' : '#')).join('')).join('\n');
                const blob = new Blob([ascii], { type: 'text/plain' });
                data = URL.createObjectURL(blob);
                filename = `dungeon-${Date.now()}.txt`;
                break;
        }

        const link = document.createElement('a');
        link.href = data;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        if (format === 'ascii') URL.revokeObjectURL(data);
    };

    return (
        <div className="p-6 h-full flex flex-col md:flex-row gap-6">
            {/* Settings Panel */}
            <div className="w-full md:w-1/3 md:max-w-sm flex-shrink-0">
                <div className="space-y-4 bg-gray-800/60 p-4 rounded-xl">
                    <h3 className="text-lg font-semibold text-white">Dungeon Parameters</h3>
                    <p className="text-xs text-green-400">Running Locally (Instant)</p>
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">Algorithm</label>
                        <select value={algorithm} onChange={e => setAlgorithm(e.target.value as DungeonAlgorithm)} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3">
                            {algorithms.map(alg => <option key={alg} value={alg}>{alg}</option>)}
                        </select>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <NumberInput label="Width" value={width} onChange={setWidth} min={10} max={200} />
                        <NumberInput label="Height" value={height} onChange={setHeight} min={10} max={200} />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">Seed (optional)</label>
                        <div className="flex gap-2">
                            <input type="text" value={seed} onChange={e => setSeed(e.target.value)} className="w-full bg-gray-700 border border-gray-600 rounded-lg p-3" />
                            <button onClick={handleRandomSeed} className="p-3 bg-gray-600 rounded-lg hover:bg-gray-500"><RefreshCw size={18} /></button>
                        </div>
                    </div>
                </div>
                <button onClick={handleGenerate} disabled={isLoading} className="mt-6 w-full flex items-center justify-center bg-green-600 text-white font-semibold py-3 px-6 rounded-lg hover:bg-green-500 disabled:bg-green-800">
                    {isLoading ? <Loader2 className="animate-spin mr-2" /> : <Wand2 className="h-5 w-5 mr-2" />}
                    Generate Dungeon
                </button>
                 <div className="mt-4 p-4 bg-gray-800/60 rounded-xl">
                    <h3 className="text-lg font-semibold text-white mb-3">Export Options</h3>
                    <div className="space-y-2">
                        <button onClick={() => handleExport('png')} disabled={!dungeonData} className="w-full flex items-center justify-center gap-2 bg-gray-700 text-white font-semibold py-2 px-4 rounded-lg hover:bg-gray-600 disabled:bg-gray-800 disabled:cursor-not-allowed">
                            <Download size={16} /> Export as PNG
                        </button>
                         <button onClick={() => handleExport('json')} disabled={!dungeonData} className="w-full flex items-center justify-center gap-2 bg-gray-700 text-white font-semibold py-2 px-4 rounded-lg hover:bg-gray-600 disabled:bg-gray-800 disabled:cursor-not-allowed">
                            <Download size={16} /> Export as JSON
                        </button>
                         <button onClick={() => handleExport('ascii')} disabled={!dungeonData} className="w-full flex items-center justify-center gap-2 bg-gray-700 text-white font-semibold py-2 px-4 rounded-lg hover:bg-gray-600 disabled:bg-gray-800 disabled:cursor-not-allowed">
                            <Download size={16} /> Export as ASCII
                        </button>
                    </div>
                </div>
            </div>

            {/* Results Panel */}
            <div className="flex-grow flex flex-col overflow-hidden">
                <div className="flex-grow bg-gray-800/60 rounded-xl overflow-auto p-4 flex items-center justify-center">
                    {isLoading && <Loader2 size={32} className="animate-spin text-indigo-400" />}
                    {!isLoading && !dungeonData && <p className="text-gray-500">Your dungeon map will appear here.</p>}
                    {dungeonData && <canvas ref={canvasRef} />}
                </div>
            </div>
        </div>
    );
};

export default DungeonGenerator;
