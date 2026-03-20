
import React, { useState, useEffect, useCallback } from 'react';
import { useProject } from '../hooks/useProject';
import { dbService } from '../services/dbService';
import { Calendar as CalendarType, CalendarProperties } from '../types';
import CalendarView from '../components/CalendarView';
import CalendarPropertiesModal from '../components/CalendarPropertiesModal';
import { Loader2 } from 'lucide-react';

const defaultCalendarProps: CalendarProperties = {
    eras: [
        { id: '1', name: 'Before Common Era', abbreviation: 'BCE', startYear: 1, yearLength: 799, countBackwards: true },
        { id: '2', name: 'Common Era', abbreviation: 'CE', startYear: 1, yearLength: 3000, countBackwards: false },
    ],
    months: [
        { id: 'm1', name: 'January', length: 31 }, { id: 'm2', name: 'February', length: 28 },
        { id: 'm3', name: 'March', length: 31 }, { id: 'm4', name: 'April', length: 30 },
        { id: 'm5', name: 'May', length: 31 }, { id: 'm6', name: 'June', length: 30 },
        { id: 'm7', name: 'July', length: 31 }, { id: 'm8', name: 'August', length: 31 },
        { id: 'm9', name: 'September', length: 30 }, { id: 'm10', name: 'October', length: 31 },
        { id: 'm11', name: 'November', length: 30 }, { id: 'm12', name: 'December', length: 31 },
    ],
    week: {
        dayNames: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    },
    moons: [],
    seasons: []
};

const Calendar: React.FC = () => {
    const { currentProject } = useProject();
    const [calendars, setCalendars] = useState<CalendarType[]>([]);
    const [activeCalendar, setActiveCalendar] = useState<CalendarType | null>(null);
    const [isPropertiesModalOpen, setIsPropertiesModalOpen] = useState(false);

    useEffect(() => {
        if (currentProject) {
            const loadCalendars = async () => {
                const projCalendars = await dbService.getCalendarsForProject(currentProject.id);
                if (projCalendars.length > 0) {
                    setCalendars(projCalendars);
                    setActiveCalendar(projCalendars[0]);
                } else {
                    const defaultCal: CalendarType = {
                        id: `cal-${Date.now()}`,
                        projectId: currentProject.id,
                        name: 'New Calendar',
                        description: 'A standard calendar system.',
                        properties: defaultCalendarProps,
                        createdAt: new Date(),
                        updatedAt: new Date(),
                    };
                    await dbService.saveCalendar(defaultCal);
                    setCalendars([defaultCal]);
                    setActiveCalendar(defaultCal);
                }
            };
            loadCalendars();
        }
    }, [currentProject]);

    const handleSaveProperties = async (newProperties: CalendarProperties) => {
        if (activeCalendar) {
            const updatedCalendar = { ...activeCalendar, properties: newProperties, updatedAt: new Date() };
            setActiveCalendar(updatedCalendar);
            await dbService.saveCalendar(updatedCalendar);
            setCalendars(prev => prev.map(c => c.id === updatedCalendar.id ? updatedCalendar : c));
        }
        setIsPropertiesModalOpen(false);
    };

    if (!activeCalendar) {
        return <div className="h-full flex items-center justify-center"><Loader2 className="animate-spin" /> Loading Calendar...</div>;
    }

    return (
        <div className="h-full">
            <CalendarView 
                calendar={activeCalendar}
                onOpenProperties={() => setIsPropertiesModalOpen(true)}
            />
            {isPropertiesModalOpen && (
                <CalendarPropertiesModal
                    properties={activeCalendar.properties}
                    onClose={() => setIsPropertiesModalOpen(false)}
                    onSave={handleSaveProperties}
                />
            )}
        </div>
    );
};

export default Calendar;
