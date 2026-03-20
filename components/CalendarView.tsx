import React, { useState } from 'react';
import { Calendar as CalendarType } from '../types';
import { Icon } from './Icon';

interface CalendarViewProps {
    calendar: CalendarType;
    onOpenProperties: () => void;
}

const CalendarView: React.FC<CalendarViewProps> = ({ calendar, onOpenProperties }) => {
    const [viewDate, setViewDate] = useState({ year: 2025, monthIndex: 10 }); // November 2025
    const [zoom, setZoom] = useState(100);

    const daysOfWeek = calendar.properties.week.dayNames;
    const currentEra = calendar.properties.eras.find(era => viewDate.year <= era.yearLength) || calendar.properties.eras[calendar.properties.eras.length - 1];
    
    // Placeholder day generation for a 30-day month starting on a Friday.
    const daysInMonth = 30;
    const firstDayOfMonth = 5; 
    const calendarDays = Array(daysInMonth + firstDayOfMonth).fill(null).map((_, i) => i < firstDayOfMonth ? null : i - firstDayOfMonth + 1);
    
    const weeks = [];
    while (calendarDays.length > 0) {
        weeks.push(calendarDays.splice(0, 7));
    }

    return (
        <div className="flex h-full bg-gray-900 text-gray-300">
            {/* Left Sidebar */}
            <div className="w-64 flex-shrink-0 bg-gray-800 p-4 border-r border-gray-700">
                <h2 className="text-xl font-bold">{calendar.name}</h2>
                <textarea 
                    placeholder="Add a description..."
                    className="w-full h-24 bg-transparent text-sm text-gray-400 mt-2 resize-none focus:outline-none"
                    defaultValue={calendar.description}
                />
            </div>

            {/* Main View */}
            <div className="flex-grow flex flex-col">
                {/* Header */}
                <header className="flex-shrink-0 flex items-center justify-between p-2 border-b border-gray-700 bg-gray-800">
                    <div className="flex items-center gap-2">
                        <select value={zoom} onChange={e => setZoom(Number(e.target.value))} className="bg-gray-700 text-sm rounded px-2 py-1 focus:outline-none focus:ring-2 focus:ring-indigo-500">
                            <option value={100}>100%</option>
                        </select>
                        <div className="flex items-center border border-gray-600 rounded">
                            <button className="p-1.5 hover:bg-gray-700 rounded-l"><Icon name="chevronLeft" size={16}/></button>
                            <button className="p-1.5 hover:bg-gray-700 border-l border-gray-600 rounded-r"><Icon name="chevronRight" size={16}/></button>
                        </div>
                        <h3 className="font-semibold text-white">November, {viewDate.year} ({currentEra.abbreviation})</h3>
                    </div>
                    <div className="flex items-center gap-2">
                        <button className="bg-indigo-600 px-3 py-1.5 rounded text-sm flex items-center gap-1 hover:bg-indigo-500"><Icon name="plus" size={14}/> Add Event</button>
                        <button className="bg-gray-700 px-3 py-1.5 rounded text-sm flex items-center gap-1 hover:bg-gray-600"><Icon name="filter" size={14}/></button>
                        <select className="bg-gray-700 text-sm rounded px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500">
                            <option>Months</option>
                        </select>
                        <button onClick={onOpenProperties} className="bg-gray-700 px-3 py-1.5 rounded text-sm hover:bg-gray-600">Properties</button>
                    </div>
                     <div className="flex items-center gap-4">
                        <button className="text-gray-400 hover:text-white"><Icon name="search" size={18}/></button>
                        <button className="text-gray-400 hover:text-white"><Icon name="calendar" size={18}/></button>
                     </div>
                </header>

                {/* Grid */}
                <div className="flex-grow overflow-auto">
                    <div className="grid grid-cols-7 min-w-[1200px]">
                        {daysOfWeek.map(day => (
                            <div key={day} className="text-center font-semibold text-xs uppercase tracking-wider py-2 border-b border-r border-gray-700 bg-gray-800/50">{day}</div>
                        ))}
                        {weeks.flat().map((day, index) => (
                            <div key={index} className={`h-36 border-b border-r border-gray-700 p-1 text-xs ${index % 7 === 6 ? 'border-r-0' : ''}`}>
                                {day && <span className="text-gray-400">{day}</span>}
                                { [7, 14, 21].includes(day || 0) && <div className="mt-2 ml-2 w-2 h-2 rounded-full bg-gray-500"></div> }
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CalendarView;
