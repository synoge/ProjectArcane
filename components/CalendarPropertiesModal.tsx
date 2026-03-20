
import React, { useState } from 'react';
import { CalendarProperties, Era, MonthDefinition, Moon, Season } from '../types';
import { Icon } from './Icon';
import { Trash2, GripVertical, Plus } from 'lucide-react';

interface CalendarPropertiesModalProps {
    properties: CalendarProperties;
    onClose: () => void;
    onSave: (newProperties: CalendarProperties) => void;
}

const NumberInput: React.FC<{ value: number, onChange: (val: number) => void, label: string, className?: string }> = ({ value, onChange, label, className }) => (
    <div className={`flex-grow ${className || ''}`}>
         <label className="text-xs text-gray-400 mb-1 block">{label}</label>
        <div className="relative flex items-center">
            <button onClick={() => onChange(value - 1)} className="px-3 py-2 bg-gray-600 rounded-l-md hover:bg-gray-500 text-white">-</button>
            <input 
                type="number" 
                value={value} 
                onChange={e => onChange(parseInt(e.target.value, 10) || 0)}
                className="w-full text-center bg-gray-700 border-y border-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 p-2 text-white"
            />
            <button onClick={() => onChange(value + 1)} className="px-3 py-2 bg-gray-600 rounded-r-md hover:bg-gray-500 text-white">+</button>
        </div>
    </div>
);

const CalendarPropertiesModal: React.FC<CalendarPropertiesModalProps> = ({ properties, onClose, onSave }) => {
    const [localProps, setLocalProps] = useState<CalendarProperties>(properties);
    const [activeTab, setActiveTab] = useState('Eras');

    const handleSave = () => {
        onSave(localProps);
    };
    
    // --- Eras ---
    const updateEra = (id: string, updates: Partial<Era>) => {
        setLocalProps(prev => ({ ...prev, eras: prev.eras.map(era => era.id === id ? { ...era, ...updates } : era) }));
    };
    const addEra = () => {
        const newEra: Era = { id: `era-${Date.now()}`, name: 'New Era', abbreviation: 'NE', startYear: 1, yearLength: 1000, countBackwards: false };
        setLocalProps(prev => ({ ...prev, eras: [...prev.eras, newEra] }));
    };
    const deleteEra = (id: string) => {
        if (localProps.eras.length > 1) setLocalProps(prev => ({...prev, eras: prev.eras.filter(era => era.id !== id)}));
        else alert("You must have at least one era.");
    };

    // --- Months ---
    const updateMonth = (id: string, updates: Partial<MonthDefinition>) => {
        setLocalProps(prev => ({ ...prev, months: prev.months.map(m => m.id === id ? { ...m, ...updates } : m) }));
    };
    const addMonth = () => {
        const newMonth: MonthDefinition = { id: `month-${Date.now()}`, name: 'New Month', length: 30 };
        setLocalProps(prev => ({ ...prev, months: [...prev.months, newMonth] }));
    };
    const deleteMonth = (id: string) => {
        if (localProps.months.length > 1) setLocalProps(prev => ({...prev, months: prev.months.filter(m => m.id !== id)}));
        else alert("You must have at least one month.");
    };

    // --- Weeks ---
    const updateDayName = (index: number, name: string) => {
        const newDays = [...localProps.week.dayNames];
        newDays[index] = name;
        setLocalProps(prev => ({ ...prev, week: { ...prev.week, dayNames: newDays } }));
    };
    const addDay = () => {
        setLocalProps(prev => ({ ...prev, week: { ...prev.week, dayNames: [...prev.week.dayNames, 'New Day'] } }));
    };
    const deleteDay = (index: number) => {
        if (localProps.week.dayNames.length > 1) {
            const newDays = [...localProps.week.dayNames];
            newDays.splice(index, 1);
            setLocalProps(prev => ({ ...prev, week: { ...prev.week, dayNames: newDays } }));
        } else alert("You must have at least one day in a week.");
    };

    // --- Moons ---
    const updateMoon = (id: string, updates: Partial<Moon>) => {
        setLocalProps(prev => ({ ...prev, moons: prev.moons.map(m => m.id === id ? { ...m, ...updates } : m) }));
    };
    const addMoon = () => {
        const newMoon: Moon = { id: `moon-${Date.now()}`, name: 'Luna', cycle: 28 };
        setLocalProps(prev => ({ ...prev, moons: [...prev.moons, newMoon] }));
    };
    const deleteMoon = (id: string) => {
        setLocalProps(prev => ({ ...prev, moons: prev.moons.filter(m => m.id !== id) }));
    };

    // --- Seasons ---
    const updateSeason = (id: string, updates: Partial<Season>) => {
        setLocalProps(prev => ({ ...prev, seasons: prev.seasons.map(s => s.id === id ? { ...s, ...updates } : s) }));
    };
    const addSeason = () => {
        const newSeason: Season = { id: `season-${Date.now()}`, name: 'New Season', startDate: { month: 1, day: 1 } };
        setLocalProps(prev => ({ ...prev, seasons: [...prev.seasons, newSeason] }));
    };
    const deleteSeason = (id: string) => {
        setLocalProps(prev => ({ ...prev, seasons: prev.seasons.filter(s => s.id !== id) }));
    };


    const tabs = ['Eras', 'Months', 'Weeks', 'Moons', 'Seasons'];

    return (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-gray-800 rounded-xl border border-gray-700 w-full max-w-5xl h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
                <header className="flex justify-between items-center p-4 border-b border-gray-700">
                    <h2 className="text-xl font-bold text-white">Calendar Properties</h2>
                    <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-700"><Icon name="x" className="h-6 w-6 text-gray-400"/></button>
                </header>

                <div className="flex-grow flex overflow-hidden">
                    {/* Sidebar */}
                    <div className="w-56 flex-shrink-0 bg-gray-900/50 p-4 border-r border-gray-700">
                        <ul className="space-y-1">
                            {tabs.map(tab => (
                                <li key={tab}>
                                    <button 
                                        onClick={() => setActiveTab(tab)}
                                        className={`w-full text-left px-3 py-2 rounded text-sm font-medium flex items-center gap-3 ${activeTab === tab ? 'bg-indigo-600 text-white' : 'hover:bg-gray-700 text-gray-300'}`}
                                    >
                                        <Icon name="calendar" size={16} /> {tab}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Content */}
                    <div className="flex-grow p-6 overflow-y-auto">
                        {activeTab === 'Eras' && (
                            <div>
                                <div className="flex justify-between items-center mb-6">
                                    <h3 className="text-lg font-semibold flex items-center gap-2 text-white">Eras</h3>
                                    <button onClick={addEra} className="bg-gray-700 px-3 py-1 rounded text-sm hover:bg-gray-600 flex items-center gap-1 text-white"><Plus size={14}/> Add Era</button>
                                </div>
                                <div className="space-y-4">
                                    {localProps.eras.map((era, index) => (
                                        <div key={era.id} className="p-4 bg-gray-900/50 rounded-lg flex items-start gap-4 border border-gray-700">
                                            <span className="text-gray-500 font-bold mt-2 w-6">{index + 1}.</span>
                                            <div className="flex-grow space-y-4">
                                                <div className="grid grid-cols-2 gap-4">
                                                    <div>
                                                        <label className="text-xs text-gray-400 mb-1 block">Era Name</label>
                                                        <input 
                                                            type="text" 
                                                            value={era.name}
                                                            onChange={e => updateEra(era.id, { name: e.target.value })}
                                                            className="bg-gray-700 p-2 rounded w-full border border-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-white"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="text-xs text-gray-400 mb-1 block">Abbreviation</label>
                                                        <input 
                                                            type="text" 
                                                            value={era.abbreviation}
                                                            onChange={e => updateEra(era.id, { abbreviation: e.target.value })}
                                                            className="bg-gray-700 p-2 rounded w-full border border-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-white"
                                                        />
                                                    </div>
                                                </div>
                                                 <div className="flex gap-4">
                                                    <NumberInput label="Start Year" value={era.startYear} onChange={val => updateEra(era.id, { startYear: val })} />
                                                    <NumberInput label="Total Years" value={era.yearLength} onChange={val => updateEra(era.id, { yearLength: val })} />
                                                 </div>
                                                 <label className="flex items-center gap-2 text-sm pt-2 cursor-pointer text-gray-300">
                                                    <input 
                                                        type="checkbox" 
                                                        checked={era.countBackwards}
                                                        onChange={e => updateEra(era.id, { countBackwards: e.target.checked })}
                                                        className="h-4 w-4 bg-gray-700 border-gray-600 text-indigo-500 rounded focus:ring-indigo-600"
                                                    />
                                                    Count Years Backwards (e.g., BCE)
                                                 </label>
                                            </div>
                                            <button onClick={() => deleteEra(era.id)} className="text-gray-500 p-2 hover:text-red-400"><Trash2 size={18}/></button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {activeTab === 'Months' && (
                             <div>
                                <div className="flex justify-between items-center mb-6">
                                    <h3 className="text-lg font-semibold text-white">Months</h3>
                                    <button onClick={addMonth} className="bg-gray-700 px-3 py-1 rounded text-sm hover:bg-gray-600 flex items-center gap-1 text-white"><Plus size={14}/> Add Month</button>
                                </div>
                                <div className="space-y-2">
                                    {localProps.months.map((month, index) => (
                                        <div key={month.id} className="flex items-center gap-3 p-3 bg-gray-900/50 rounded-lg border border-gray-700">
                                            <GripVertical className="text-gray-600 cursor-grab" size={16} />
                                            <span className="text-gray-500 font-mono w-6 text-center">{index + 1}</span>
                                            <input 
                                                type="text" 
                                                value={month.name}
                                                onChange={e => updateMonth(month.id, { name: e.target.value })}
                                                className="bg-gray-700 p-2 rounded border border-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 flex-grow text-white"
                                            />
                                            <div className="w-32">
                                                 <NumberInput label="Days" value={month.length} onChange={val => updateMonth(month.id, { length: val })} className="mb-0" />
                                            </div>
                                            <button onClick={() => deleteMonth(month.id)} className="text-gray-500 p-2 hover:text-red-400"><Trash2 size={16}/></button>
                                        </div>
                                    ))}
                                </div>
                             </div>
                        )}

                        {activeTab === 'Weeks' && (
                            <div>
                                <div className="flex justify-between items-center mb-6">
                                    <h3 className="text-lg font-semibold text-white">Days of the Week</h3>
                                    <button onClick={addDay} className="bg-gray-700 px-3 py-1 rounded text-sm hover:bg-gray-600 flex items-center gap-1 text-white"><Plus size={14}/> Add Day</button>
                                </div>
                                <div className="space-y-2">
                                    {localProps.week.dayNames.map((day, index) => (
                                        <div key={index} className="flex items-center gap-3 p-3 bg-gray-900/50 rounded-lg border border-gray-700">
                                            <span className="text-gray-500 font-mono w-6 text-center">{index + 1}</span>
                                            <input 
                                                type="text" 
                                                value={day}
                                                onChange={e => updateDayName(index, e.target.value)}
                                                className="bg-gray-700 p-2 rounded border border-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 flex-grow text-white"
                                            />
                                            <button onClick={() => deleteDay(index)} className="text-gray-500 p-2 hover:text-red-400"><Trash2 size={16}/></button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {activeTab === 'Moons' && (
                             <div>
                                <div className="flex justify-between items-center mb-6">
                                    <h3 className="text-lg font-semibold text-white">Celestial Bodies</h3>
                                    <button onClick={addMoon} className="bg-gray-700 px-3 py-1 rounded text-sm hover:bg-gray-600 flex items-center gap-1 text-white"><Plus size={14}/> Add Moon</button>
                                </div>
                                <div className="space-y-3">
                                    {localProps.moons.map((moon) => (
                                        <div key={moon.id} className="p-4 bg-gray-900/50 rounded-lg border border-gray-700 flex items-center gap-4">
                                            <div className="flex-grow grid grid-cols-2 gap-4">
                                                <div>
                                                    <label className="text-xs text-gray-400 mb-1 block">Moon Name</label>
                                                    <input 
                                                        type="text" 
                                                        value={moon.name}
                                                        onChange={e => updateMoon(moon.id, { name: e.target.value })}
                                                        className="bg-gray-700 p-2 rounded w-full border border-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-white"
                                                    />
                                                </div>
                                                <NumberInput label="Cycle (Days)" value={moon.cycle} onChange={val => updateMoon(moon.id, { cycle: val })} />
                                            </div>
                                            <button onClick={() => deleteMoon(moon.id)} className="text-gray-500 p-2 hover:text-red-400"><Trash2 size={16}/></button>
                                        </div>
                                    ))}
                                     {localProps.moons.length === 0 && <p className="text-gray-500 text-center py-8">No moons defined.</p>}
                                </div>
                            </div>
                        )}

                        {activeTab === 'Seasons' && (
                            <div>
                                <div className="flex justify-between items-center mb-6">
                                    <h3 className="text-lg font-semibold text-white">Seasons</h3>
                                    <button onClick={addSeason} className="bg-gray-700 px-3 py-1 rounded text-sm hover:bg-gray-600 flex items-center gap-1 text-white"><Plus size={14}/> Add Season</button>
                                </div>
                                <div className="space-y-3">
                                    {localProps.seasons.map((season) => (
                                        <div key={season.id} className="p-4 bg-gray-900/50 rounded-lg border border-gray-700 flex items-center gap-4">
                                            <div className="flex-grow grid grid-cols-3 gap-4">
                                                <div className="col-span-1">
                                                    <label className="text-xs text-gray-400 mb-1 block">Season Name</label>
                                                    <input 
                                                        type="text" 
                                                        value={season.name}
                                                        onChange={e => updateSeason(season.id, { name: e.target.value })}
                                                        className="bg-gray-700 p-2 rounded w-full border border-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-white"
                                                    />
                                                </div>
                                                <div className="col-span-2 flex gap-2 items-end">
                                                    <div className="flex-grow">
                                                        <label className="text-xs text-gray-400 mb-1 block">Start Month</label>
                                                        <select 
                                                            value={season.startDate.month}
                                                            onChange={e => updateSeason(season.id, { startDate: { ...season.startDate, month: parseInt(e.target.value) } })}
                                                            className="bg-gray-700 p-2 rounded w-full border border-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-white"
                                                        >
                                                            {localProps.months.map((m, i) => <option key={m.id} value={i + 1}>{m.name}</option>)}
                                                        </select>
                                                    </div>
                                                    <div className="w-24">
                                                         <NumberInput label="Day" value={season.startDate.day} onChange={val => updateSeason(season.id, { startDate: { ...season.startDate, day: val } })} className="mb-0" />
                                                    </div>
                                                </div>
                                            </div>
                                            <button onClick={() => deleteSeason(season.id)} className="text-gray-500 p-2 hover:text-red-400"><Trash2 size={16}/></button>
                                        </div>
                                    ))}
                                     {localProps.seasons.length === 0 && <p className="text-gray-500 text-center py-8">No seasons defined.</p>}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
                
                <footer className="p-4 border-t border-gray-700 flex justify-end">
                    <button onClick={handleSave} className="bg-indigo-600 text-white px-4 py-2 rounded hover:bg-indigo-500 font-semibold">Save Changes</button>
                </footer>
            </div>
        </div>
    );
};

export default CalendarPropertiesModal;
