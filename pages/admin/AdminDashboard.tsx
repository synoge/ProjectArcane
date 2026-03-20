

import React, { useState, useCallback, useEffect, useRef } from 'react';
import { dbService } from '../../services/dbService';
import { appConfigRepository } from '../../services/repositories/appConfigRepository';
// FIX: Changed import from FigmentsOptions to AssetForgeOptions
import { AdminAsset, AppConfig, StoryBible, PublicAsset, PublicAssetCollection, HelpContentData, User, Project, DocType, AssetForgeOptions, AuditLog, ModerationItem, Page, LayoutConfig, SidebarLinkConfig } from '../../types';
import { Upload, Trash2, Image, Settings, Palette, BookCopy, PackagePlus, Loader2, HelpCircle, Save, Edit, Plus, X, Users, BarChart, ToggleRight, Divide, Folder, ToggleLeft, FileText, Megaphone, FileCode, Eye, Activity, CheckCircle, AlertTriangle, Info, Database, PenTool, Wand2, ClipboardList, ShieldCheck, UserCheck, XCircle, CheckSquare, Square, Layout, Link as LinkIcon, Menu } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useNavigate } from 'react-router-dom';
import * as d3 from 'd3';
import IconPicker from '../../components/IconPicker';
import { Icon } from '../../components/Icon';

const ADMIN_AUTH_KEY = 'chimera-admin-auth';

// --- Helper Components ---

const UserDetailsModal: React.FC<{ user: User; projects: Project[]; onClose: () => void }> = ({ user, projects, onClose }) => {
    const userProjects = projects.filter(p => p.ownerId === user.id);
    const totalStorageEstimate = userProjects.length * 2.5; // Mock estimate in MB

    return (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-gray-800 rounded-xl border border-gray-600 w-full max-w-2xl" onClick={e => e.stopPropagation()}>
                <header className="flex justify-between items-center p-4 border-b border-gray-700">
                    <h2 className="text-lg font-bold text-white flex items-center gap-2"><Users size={18}/> User Details: {user.email}</h2>
                    <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-700"><X size={18} /></button>
                </header>
                <div className="p-6 grid grid-cols-2 gap-6">
                    <div className="space-y-4">
                        <div className="p-4 bg-gray-900/50 rounded-lg">
                            <h3 className="text-sm text-gray-400 mb-1">Account Status</h3>
                            <div className="flex items-center gap-2">
                                {user.isActive ? <CheckCircle size={16} className="text-green-400"/> : <X size={16} className="text-red-400"/>}
                                <span className={user.isActive ? 'text-green-400' : 'text-red-400'}>{user.isActive ? 'Active' : 'Inactive'}</span>
                            </div>
                        </div>
                        <div className="p-4 bg-gray-900/50 rounded-lg">
                             <h3 className="text-sm text-gray-400 mb-1">API Usage (Monthly)</h3>
                             <div className="flex items-center gap-2">
                                <Activity size={16} className="text-indigo-400"/>
                                <span className="text-lg font-bold">{(Math.random() * 50000).toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ",")} tokens</span>
                            </div>
                        </div>
                    </div>
                    <div className="space-y-4">
                        <div className="p-4 bg-gray-900/50 rounded-lg">
                             <h3 className="text-sm text-gray-400 mb-1">Storage Used</h3>
                             <div className="flex items-center gap-2">
                                <Database size={16} className="text-yellow-400"/>
                                <span className="text-lg font-bold">{totalStorageEstimate.toFixed(1)} MB</span>
                            </div>
                        </div>
                        <div className="p-4 bg-gray-900/50 rounded-lg">
                            <h3 className="text-sm text-gray-400 mb-1">Last Active</h3>
                            <p className="font-mono">{new Date(Date.now() - Math.random() * 1000000000).toLocaleDateString()}</p>
                        </div>
                    </div>
                    <div className="col-span-2 mt-2">
                         <h3 className="font-semibold text-gray-300 mb-2">Project List ({userProjects.length})</h3>
                         <div className="max-h-48 overflow-y-auto space-y-1 pr-2">
                            {userProjects.length > 0 ? userProjects.map(p => (
                                <div key={p.id} className="flex justify-between items-center bg-gray-700/50 px-3 py-2 rounded-md text-sm">
                                    <span>{p.name}</span>
                                    <span className="text-gray-400 text-xs">{new Date(p.updatedAt).toLocaleDateString()}</span>
                                </div>
                            )) : <p className="text-gray-500 text-sm">No projects created.</p>}
                         </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

const UserManager: React.FC = () => {
    const [users, setUsers] = useState<User[]>([]);
    const [projects, setProjects] = useState<Project[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedUser, setSelectedUser] = useState<User | null>(null);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

    const refreshData = async () => {
        setIsLoading(true);
        const [userList, projectList] = await Promise.all([
            dbService.getAllUsers(),
            dbService.getAllProjects(),
        ]);
        setUsers(userList);
        setProjects(projectList);
        setIsLoading(false);
    };

    useEffect(() => {
        refreshData();
    }, []);

    const filteredUsers = React.useMemo(() => {
        return users.filter(user => user.email.toLowerCase().includes(searchTerm.toLowerCase()));
    }, [users, searchTerm]);

    const getProjectCount = (userId: string) => {
        return projects.filter(p => p.ownerId === userId).length;
    };

    const handleToggleActive = async (user: User) => {
        const updatedUser = { ...user, isActive: !user.isActive };
        await dbService.updateUser(updatedUser);
        setUsers(users.map(u => u.id === user.id ? updatedUser : u));
        dbService.saveAuditLog({ id: `log-${Date.now()}`, timestamp: new Date(), action: updatedUser.isActive ? 'USER_ACTIVATE' : 'USER_DEACTIVATE', adminUser: 'admin', details: `Toggled active status for user ${user.email}`, targetId: user.id });
    };

    const toggleSelection = (id: string) => {
        const newSet = new Set(selectedIds);
        if (newSet.has(id)) newSet.delete(id);
        else newSet.add(id);
        setSelectedIds(newSet);
    };

    const handleBulkAction = async (action: 'activate' | 'deactivate' | 'delete') => {
        if (action === 'delete') {
            if (!window.confirm(`Are you sure you want to delete ${selectedIds.size} users?`)) return;
            // Mock implementation of delete - no real delete user method in dbService yet besides individual project cleanups
            alert("Bulk delete not fully implemented in demo.");
            setSelectedIds(new Set());
            return;
        }

        const updates = users.filter(u => selectedIds.has(u.id)).map(u => ({ ...u, isActive: action === 'activate' }));
        for (const updatedUser of updates) {
            await dbService.updateUser(updatedUser);
             dbService.saveAuditLog({ id: `log-${Date.now()}-${Math.random()}`, timestamp: new Date(), action: action === 'activate' ? 'USER_ACTIVATE' : 'USER_DEACTIVATE', adminUser: 'admin', details: `Bulk ${action} for user ${updatedUser.email}`, targetId: updatedUser.id });
        }
        setUsers(users.map(u => selectedIds.has(u.id) ? { ...u, isActive: action === 'activate' } : u));
        setSelectedIds(new Set());
    };

    if (isLoading) {
        return <div className="p-8 text-center"><Loader2 className="animate-spin h-8 w-8 mx-auto text-yellow-400" /></div>;
    }

    return (
        <div className="space-y-6 relative">
            {selectedUser && <UserDetailsModal user={selectedUser} projects={projects} onClose={() => setSelectedUser(null)} />}
            <div className="flex justify-between items-center">
                <h3 className="text-xl font-bold">User Management</h3>
                <div className="relative w-64">
                    <input
                        type="text"
                        placeholder="Search by email..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        className="w-full bg-gray-900 border border-gray-700 rounded-lg pl-4 pr-4 py-2 text-sm"
                    />
                </div>
            </div>

            <div className="bg-gray-800/50 rounded-lg overflow-hidden border border-gray-700">
                <table className="w-full text-sm">
                    <thead className="bg-gray-900/50 text-xs uppercase text-gray-400">
                        <tr>
                            <th className="px-4 py-3 w-10">
                                <button onClick={() => setSelectedIds(new Set(selectedIds.size === filteredUsers.length ? [] : filteredUsers.map(u => u.id)))} className="text-gray-400">
                                    {selectedIds.size === filteredUsers.length && filteredUsers.length > 0 ? <CheckSquare size={16}/> : <Square size={16}/>}
                                </button>
                            </th>
                            <th className="px-4 py-3 text-left">Email</th>
                            <th className="px-4 py-3 text-center">Projects</th>
                            <th className="px-4 py-3 text-center">Status</th>
                            <th className="px-4 py-3 text-center">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-700">
                        {filteredUsers.map(user => (
                            <tr key={user.id} className={`hover:bg-gray-700/30 ${selectedIds.has(user.id) ? 'bg-indigo-900/20' : ''}`}>
                                <td className="px-4 py-3">
                                    <button onClick={() => toggleSelection(user.id)} className="text-gray-400">
                                        {selectedIds.has(user.id) ? <CheckSquare size={16} className="text-indigo-400"/> : <Square size={16}/>}
                                    </button>
                                </td>
                                <td className="px-4 py-3 font-medium flex items-center gap-2">
                                    {user.email}
                                    <span className="text-gray-500 font-mono text-xs">({user.id.substring(0, 8)})</span>
                                </td>
                                <td className="px-4 py-3 text-center">{getProjectCount(user.id)}</td>
                                <td className="px-4 py-3 text-center">
                                    <span className={`px-2 py-1 text-xs rounded-full ${user.isActive ? 'bg-green-900 text-green-300' : 'bg-red-900 text-red-300'}`}>
                                        {user.isActive ? 'Active' : 'Deactivated'}
                                    </span>
                                </td>
                                <td className="px-4 py-3 text-center flex items-center justify-center gap-3">
                                    <button onClick={() => setSelectedUser(user)} className="text-gray-400 hover:text-white" title="View Details">
                                        <Eye size={18} />
                                    </button>
                                    <button onClick={() => handleToggleActive(user)} className="text-gray-400 hover:text-white" title="Toggle Status">
                                        {user.isActive ? <ToggleRight size={18} className="text-green-400" /> : <ToggleLeft size={18} />}
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                 {filteredUsers.length === 0 && (
                    <div className="p-8 text-center text-gray-500">
                        No users found.
                    </div>
                )}
            </div>
            
            {/* Floating Action Bar */}
            {selectedIds.size > 0 && (
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-gray-800 rounded-full px-6 py-3 shadow-2xl border border-gray-600 flex items-center gap-4 animate-in slide-in-from-bottom-4 fade-in duration-200">
                    <span className="text-sm font-semibold">{selectedIds.size} selected</span>
                    <div className="h-4 w-px bg-gray-600"></div>
                    <button onClick={() => handleBulkAction('activate')} className="flex items-center gap-1 text-sm text-green-400 hover:text-green-300">
                        <UserCheck size={16} /> Activate
                    </button>
                    <button onClick={() => handleBulkAction('deactivate')} className="flex items-center gap-1 text-sm text-yellow-400 hover:text-yellow-300">
                        <AlertTriangle size={16} /> Deactivate
                    </button>
                    <button onClick={() => handleBulkAction('delete')} className="flex items-center gap-1 text-sm text-red-400 hover:text-red-300">
                        <Trash2 size={16} /> Delete
                    </button>
                    <button onClick={() => setSelectedIds(new Set())} className="ml-2 p-1 bg-gray-700 rounded-full hover:bg-gray-600">
                        <X size={14}/>
                    </button>
                </div>
            )}
        </div>
    );
};

const SystemHealthDashboard: React.FC = () => {
    const [projects, setProjects] = useState<Project[]>([]);
    const chartRef = useRef<SVGSVGElement>(null);
    const chartRef2 = useRef<SVGSVGElement>(null);
    const [latencyData, setLatencyData] = useState<{time: number, value: number}[]>([]);

    useEffect(() => {
        const fetchData = async () => {
            const projectList = await dbService.getAllProjects();
            setProjects(projectList);
        };
        fetchData();

        // Simulate real-time latency data
        const interval = setInterval(() => {
            setLatencyData(prev => {
                const now = Date.now();
                const newValue = 50 + Math.random() * 150;
                const newData = [...prev, { time: now, value: newValue }].slice(-30); // Keep last 30 points
                return newData;
            });
        }, 1000);
        return () => clearInterval(interval);
    }, []);

    // Chart 1: Projects Created Over Time (Static, existing)
    useEffect(() => {
        if (projects.length === 0 || !chartRef.current) return;
        const data = d3.rollups(
            projects,
            v => v.length,
            d => d3.timeDay.floor(new Date(d.createdAt))
        ).map(([date, count]) => ({ date, count }));
        
        data.sort((a,b) => a.date.getTime() - b.date.getTime());

        const svg = d3.select(chartRef.current);
        svg.selectAll('*').remove();
        const { width, height } = chartRef.current.getBoundingClientRect();
        const margin = { top: 20, right: 20, bottom: 30, left: 40 };

        const x = d3.scaleBand<Date>()
            .domain(data.map(d => d.date))
            .range([margin.left, width - margin.right])
            .padding(0.2);

        const y = d3.scaleLinear()
            .domain([0, d3.max(data, d => d.count) || 0]).nice()
            .range([height - margin.bottom, margin.top]);

        const xAxis = (g: any) => g
            .attr('transform', `translate(0,${height - margin.bottom})`)
            .call(d3.axisBottom(x).tickFormat(d3.timeFormat("%b %d") as any).tickSizeOuter(0))
            .selectAll("text")
            .style("fill", "#9ca3af");

        const yAxis = (g: any) => g
            .attr('transform', `translate(${margin.left},0)`)
            .call(d3.axisLeft(y).ticks(5))
            .selectAll("text")
            .style("fill", "#9ca3af");

        svg.append('g').call(xAxis);
        svg.append('g').call(yAxis);

        svg.append('g')
            .selectAll('rect')
            .data(data)
            .join('rect')
            .attr('x', d => x(d.date)!)
            .attr('y', d => y(d.count))
            .attr('height', d => y(0) - y(d.count))
            .attr('width', x.bandwidth())
            .attr('fill', 'rgb(234 179 8)');

    }, [projects]);

    // Chart 2: Real-time API Latency
    useEffect(() => {
         if (latencyData.length < 2 || !chartRef2.current) return;

         const svg = d3.select(chartRef2.current);
         svg.selectAll('*').remove();
         const { width, height } = chartRef2.current.getBoundingClientRect();
         const margin = { top: 20, right: 20, bottom: 30, left: 40 };

         const x = d3.scaleLinear()
            .domain(d3.extent(latencyData, d => d.time) as [number, number])
            .range([margin.left, width - margin.right]);
         
         const y = d3.scaleLinear()
            .domain([0, 250]) // Fixed range for latency
            .range([height - margin.bottom, margin.top]);
        
         const line = d3.line<{time: number, value: number}>()
            .x(d => x(d.time))
            .y(d => y(d.value))
            .curve(d3.curveMonotoneX);
        
         const xAxis = (g: any) => g
             .attr('transform', `translate(0,${height - margin.bottom})`)
             .call(d3.axisBottom(x).tickFormat(() => '').tickSizeOuter(0)); // Hide tick text labels for real-time
             
         const yAxis = (g: any) => g
             .attr('transform', `translate(${margin.left},0)`)
             .call(d3.axisLeft(y).ticks(5))
             .selectAll("text").style("fill", "#9ca3af");

         svg.append('g').call(xAxis);
         svg.append('g').call(yAxis);
         
         // Gradient for area
         const defs = svg.append("defs");
         const gradient = defs.append("linearGradient")
             .attr("id", "latency-gradient")
             .attr("x1", "0%")
             .attr("y1", "0%")
             .attr("x2", "0%")
             .attr("y2", "100%");
         gradient.append("stop").attr("offset", "0%").attr("stop-color", "rgb(99 102 241)").attr("stop-opacity", 0.5);
         gradient.append("stop").attr("offset", "100%").attr("stop-color", "rgb(99 102 241)").attr("stop-opacity", 0);

         const area = d3.area<{time: number, value: number}>()
            .x(d => x(d.time))
            .y0(height - margin.bottom)
            .y1(d => y(d.value))
            .curve(d3.curveMonotoneX);

         svg.append('path')
            .datum(latencyData)
            .attr('fill', 'url(#latency-gradient)')
            .attr('d', area);

         svg.append('path')
            .datum(latencyData)
            .attr('fill', 'none')
            .attr('stroke', 'rgb(99 102 241)')
            .attr('stroke-width', 2)
            .attr('d', line);
            
    }, [latencyData]);


    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h3 className="text-xl font-bold flex items-center gap-2"><Activity className="text-green-400"/> System Health</h3>
                <span className="flex items-center gap-2 px-3 py-1 bg-gray-800 rounded-full text-sm">
                    <span className="relative flex h-3 w-3">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
                    </span>
                    All systems operational
                </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-gray-800/50 p-4 rounded-lg border border-gray-700 flex items-center">
                    <div className="p-3 rounded-md bg-indigo-900/50 text-indigo-400"><Activity size={20}/></div>
                    <div className="ml-4">
                        <p className="text-2xl font-bold">{latencyData[latencyData.length - 1]?.value.toFixed(0) || 0} ms</p>
                        <p className="text-sm text-gray-400">Current API Latency</p>
                    </div>
                </div>
                 <div className="bg-gray-800/50 p-4 rounded-lg border border-gray-700 flex items-center">
                    <div className="p-3 rounded-md bg-green-900/50 text-green-400"><CheckCircle size={20}/></div>
                    <div className="ml-4">
                        <p className="text-2xl font-bold">99.9%</p>
                        <p className="text-sm text-gray-400">Uptime (Last 30d)</p>
                    </div>
                </div>
                 <div className="bg-gray-800/50 p-4 rounded-lg border border-gray-700 flex items-center">
                    <div className="p-3 rounded-md bg-red-900/50 text-red-400"><AlertTriangle size={20}/></div>
                    <div className="ml-4">
                        <p className="text-2xl font-bold">0.12%</p>
                        <p className="text-sm text-gray-400">Error Rate (Last 24h)</p>
                    </div>
                </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                    <h4 className="font-semibold mb-2 text-sm text-gray-400">API Latency (Live)</h4>
                    <div className="bg-gray-800/50 p-4 rounded-lg border border-gray-700 h-64">
                        <svg ref={chartRef2} width="100%" height="100%"></svg>
                    </div>
                </div>
                 <div>
                    <h4 className="font-semibold mb-2 text-sm text-gray-400">Project Creation Trend (Last 7 days)</h4>
                    <div className="bg-gray-800/50 p-4 rounded-lg border border-gray-700 h-64">
                        <svg ref={chartRef} width="100%" height="100%"></svg>
                    </div>
                </div>
            </div>
        </div>
    );
};

const FeatureFlags: React.FC = () => {
    const FeatureToggle: React.FC<{ label: string; description: string }> = ({ label, description }) => {
        const [isEnabled, setIsEnabled] = useState(true);
        return (
            <div className="p-4 bg-gray-800/50 rounded-lg border border-gray-700 flex items-start justify-between">
                <div>
                     <h5 className="font-medium">{label}</h5>
                     <p className="text-sm text-gray-400 mt-1">{description}</p>
                </div>
                <button
                    onClick={() => setIsEnabled(!isEnabled)}
                    className={`w-12 h-6 flex-shrink-0 flex items-center rounded-full p-1 transition duration-300 ${isEnabled ? 'bg-yellow-500' : 'bg-gray-600'}`}
                >
                    <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition duration-300 ${isEnabled ? 'translate-x-6' : ''}`} />
                </button>
            </div>
        );
    }
    return (
        <div className="space-y-6">
            <h3 className="text-xl font-bold">Feature Flags</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FeatureToggle label="Chaos Engine" description="Enables dynamic world event generation" />
                <FeatureToggle label="Rodin 3D Modeler" description="Integration with Meshy API for 3D assets" />
                <FeatureToggle label="Public Asset Sharing" description="Allows users to submit assets to public library" />
                <FeatureToggle label="Project Monetization" description="Placeholder for future subscription features" />
                <FeatureToggle label="Beta Generator: Genesis" description="New comprehensive world generator" />
            </div>
        </div>
    );
};


const ImageManager: React.FC = () => {
    const [assets, setAssets] = useState<AdminAsset[]>([]);
    const [isDragging, setIsDragging] = useState(false);

    const refreshAssets = useCallback(async () => {
        const adminAssets = await dbService.getAdminAssets();
        setAssets(adminAssets.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
    }, []);

    useEffect(() => {
        refreshAssets();
    }, [refreshAssets]);

    const handleFileSelect = async (files: FileList | null) => {
        if (!files) return;
        for (const file of Array.from(files)) {
            if (file.type.startsWith('image/')) {
                const reader = new FileReader();
                reader.onloadend = async () => {
                    const newAsset: Omit<AdminAsset, 'id'> = {
                        name: file.name,
                        base64: reader.result as string,
                        createdAt: new Date(),
                    };
                    await dbService.saveAdminAsset(newAsset);
                    refreshAssets();
                };
                reader.readAsDataURL(file);
            }
        }
    };
    
    const handleDelete = async (id: string) => {
        if(window.confirm('Are you sure you want to delete this asset?')) {
            await dbService.deleteAdminAsset(id);
            refreshAssets();
        }
    }

    return (
        <div>
            <h3 className="text-xl font-bold mb-4 flex items-center gap-2"><Image /> Admin Image Repository</h3>
             <div
                onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={e => { e.preventDefault(); setIsDragging(false); }}
                onDrop={e => { e.preventDefault(); setIsDragging(false); handleFileSelect(e.dataTransfer.files); }}
                className={`p-8 border-2 border-dashed rounded-lg text-center transition-colors ${isDragging ? 'border-indigo-500 bg-indigo-900/20' : 'border-gray-600'}`}
            >
                <input type="file" id="file-upload" multiple className="hidden" onChange={e => handleFileSelect(e.target.files)} accept="image/*" />
                <label htmlFor="file-upload" className="cursor-pointer text-gray-400">
                    <Upload className="mx-auto h-12 w-12 text-gray-500" />
                    <p className="mt-2">Drag & drop images here, or click to select files</p>
                </label>
            </div>
            <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                {assets.map(asset => (
                    <div key={asset.id} className="group relative aspect-square bg-gray-700 rounded-md">
                        <img src={asset.base64} alt={asset.name} className="w-full h-full object-cover rounded-md" />
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-2 text-xs">
                            <p className="text-white truncate">{asset.name}</p>
                            <button onClick={() => handleDelete(asset.id)} className="self-end p-1.5 bg-red-800/80 rounded-full text-white hover:bg-red-700">
                                <Trash2 size={14} />
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

const ConfigManager: React.FC = () => {
    const [config, setConfig] = useState<AppConfig | null>(null);

    useEffect(() => {
        appConfigRepository.getConfig().then(setConfig);
    }, []);

    const handleColorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const newColor = e.target.value;
        if(config) {
            const newConfig = {...config, primaryColor: newColor };
            setConfig(newConfig);
            appConfigRepository.saveConfig(newConfig);
            // Notify other tabs
            localStorage.setItem('app-config-updated', Date.now().toString());
            document.documentElement.style.setProperty('--color-primary', newColor);
            dbService.saveAuditLog({ id: `log-${Date.now()}`, timestamp: new Date(), action: 'CONFIG_UPDATE', adminUser: 'admin', details: `Changed primary color to ${newColor}` });
        }
    };

    return (
        <div>
            <h3 className="text-xl font-bold mb-4 flex items-center gap-2"><Settings /> App Configuration</h3>
            <div className="p-4 bg-gray-700/50 rounded-lg max-w-md">
                <label className="flex items-center gap-4">
                    <Palette />
                    <span className="font-semibold">Primary Accent Color</span>
                    <input type="color" value={config?.primaryColor || '#8c78fa'} onChange={handleColorChange} className="bg-transparent border-0"/>
                </label>
            </div>
        </div>
    );
};

const AssetForgeConfigManager: React.FC = () => {
    const [options, setOptions] = useState<AssetForgeOptions | null>(null);
    const [activeCategory, setActiveCategory] = useState<keyof AssetForgeOptions>('genres');
    const [newItem, setNewItem] = useState('');

    const refreshOptions = useCallback(async () => {
        const opts = await dbService.getAssetForgeOptions();
        if (opts) setOptions(opts);
    }, []);

    useEffect(() => {
        refreshOptions();
    }, [refreshOptions]);

    const handleAddItem = () => {
        if (!options || !newItem.trim()) return;
        const currentItems = options[activeCategory];
        if (Array.isArray(currentItems) && !currentItems.includes(newItem.trim())) {
            const newOptions = { ...options, [activeCategory]: [...currentItems, newItem.trim()] };
            dbService.saveAssetForgeOptions(newOptions);
            // Notify other tabs
            localStorage.setItem('app-config-updated', Date.now().toString());
            setOptions(newOptions);
            setNewItem('');
        }
    };

    const handleDeleteItem = (itemToDelete: string) => {
        if (!options) return;
        if (window.confirm(`Remove "${itemToDelete}" from list?`)) {
            const currentItems = options[activeCategory];
            if (Array.isArray(currentItems)) {
                const newOptions = { ...options, [activeCategory]: currentItems.filter(item => item !== itemToDelete) };
                dbService.saveAssetForgeOptions(newOptions);
                // Notify other tabs
                localStorage.setItem('app-config-updated', Date.now().toString());
                setOptions(newOptions);
            }
        }
    };

    if (!options) return <div className="p-4"><Loader2 className="animate-spin" /></div>;

    const categories: (keyof AssetForgeOptions)[] = ['genres', 'classes', 'races', 'backgrounds', 'stylesAndMoods', 'features', 'characterFraming', 'lightingStyles', 'aspectRatios'];

    return (
        <div>
            <h3 className="text-xl font-bold mb-4 flex items-center gap-2"><Wand2 /> Figments Configuration</h3>
            <div className="grid grid-cols-4 gap-4">
                <div className="col-span-1 space-y-2">
                    {categories.map(key => (
                        <button
                            key={String(key)}
                            onClick={() => setActiveCategory(key)}
                            className={`w-full text-left px-3 py-2 rounded-md text-sm font-medium ${activeCategory === key ? 'bg-yellow-600 text-white' : 'bg-gray-700/50 text-gray-300 hover:bg-gray-700'}`}
                        >
                            {/* FIX: Use String() to ensure key is a string before calling replace */}
                            {String(key).replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}
                        </button>
                    ))}
                </div>
                <div className="col-span-3 bg-gray-700/50 p-4 rounded-lg border border-gray-600">
                    <h4 className="text-lg font-semibold mb-3 text-yellow-300">{/* FIX: Use String() to ensure activeCategory is a string before calling replace */}
                        {String(activeCategory).replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}</h4>
                    <div className="flex gap-2 mb-4">
                        <input 
                            type="text" 
                            value={newItem} 
                            onChange={e => setNewItem(e.target.value)} 
                            onKeyDown={e => e.key === 'Enter' && handleAddItem()}
                            placeholder="Add new option..." 
                            className="flex-grow bg-gray-800 p-2 rounded-md border border-gray-600 text-sm focus:border-yellow-500 outline-none"
                        />
                        <button onClick={handleAddItem} className="bg-yellow-600 text-white px-4 py-2 rounded-md hover:bg-yellow-500 flex items-center gap-1"><Plus size={16}/> Add</button>
                    </div>
                    <div className="space-y-2 max-h-96 overflow-y-auto pr-2">
                        {(options[activeCategory] as string[]).map(item => (
                            <div key={item} className="flex justify-between items-center bg-gray-800 px-3 py-2 rounded-md border border-gray-600">
                                <span className="text-sm">{item}</span>
                                <button onClick={() => handleDeleteItem(item)} className="text-gray-500 hover:text-red-400 p-1 rounded-full hover:bg-gray-700/50">
                                    <Trash2 size={14} />
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};


const LoreEditorModal: React.FC<{
    loreEntity: Omit<StoryBible['lore'][0], 'projectId' | 'createdAt' | 'updatedAt'> | null;
    onSave: (lore: Omit<StoryBible['lore'][0], 'projectId' | 'createdAt' | 'updatedAt'>) => void;
    onClose: () => void;
}> = ({ loreEntity, onSave, onClose }) => {
    const [formState, setFormState] = useState(loreEntity || { id: `lore-${Date.now()}`, name: '', doc_type: DocType.DOCUMENT, metadata: {}, content: '' });
    const [metadataStr, setMetadataStr] = useState(JSON.stringify(loreEntity?.metadata || {}, null, 2));
    const [error, setError] = useState('');

    const handleSave = () => {
        try {
            const metadata = JSON.parse(metadataStr);
            onSave({ ...formState, metadata });
            onClose();
        } catch (e) {
            setError('Invalid JSON in metadata.');
        }
    };

    return (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-gray-800 rounded-xl border border-gray-600 w-full max-w-2xl" onClick={e => e.stopPropagation()}>
                <header className="flex justify-between items-center p-4 border-b border-gray-700">
                    <h2 className="text-lg font-bold">{loreEntity ? 'Edit' : 'Add'} Lore Entity</h2>
                    <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-700"><X /></button>
                </header>
                <div className="p-6 space-y-3">
                    <input value={formState.id} onChange={e => setFormState({...formState, id: e.target.value})} placeholder="ID (unique)" required className="w-full bg-gray-700 p-2 rounded-md text-sm" />
                    <input value={formState.name} onChange={e => setFormState({...formState, name: e.target.value})} placeholder="Name" required className="w-full bg-gray-700 p-2 rounded-md text-sm" />
                    <select value={formState.doc_type} onChange={e => setFormState({...formState, doc_type: e.target.value as DocType})} className="w-full bg-gray-700 p-2 rounded-md text-sm">
                        {Object.values(DocType).map(dt => <option key={dt} value={dt}>{dt}</option>)}
                    </select>
                    <label className="text-xs text-gray-400">Metadata (JSON Object)</label>
                    <textarea value={metadataStr} onChange={e => setMetadataStr(e.target.value)} rows={4} className="w-full bg-gray-900 p-2 rounded-md font-mono text-xs"/>
                    {error && <p className="text-xs text-red-400">{error}</p>}
                    <label className="text-xs text-gray-400">Content</label>
                    <textarea value={formState.content} onChange={e => setFormState({...formState, content: e.target.value})} rows={6} className="w-full bg-gray-700 p-2 rounded-md text-sm"/>
                </div>
                <footer className="p-4 border-t border-gray-700 flex justify-end">
                    <button onClick={handleSave} className="bg-yellow-600 hover:bg-yellow-500 text-white font-semibold py-2 px-4 rounded-md">Save Entity</button>
                </footer>
            </div>
        </div>
    );
};

const StoryBibleManager: React.FC = () => {
    const [bibles, setBibles] = useState<StoryBible[]>([]);
    const [editingBible, setEditingBible] = useState<StoryBible | null>(null);
    const [editingLore, setEditingLore] = useState<Omit<StoryBible['lore'][0], 'projectId' | 'createdAt' | 'updatedAt'> | null>(null);
    const [isCreatingNew, setIsCreatingNew] = useState(false);

    const refreshBibles = useCallback(() => {
        dbService.getStoryBibles().then(setBibles);
    }, []);

    useEffect(() => { refreshBibles(); }, [refreshBibles]);

    const handleSaveBible = async () => {
        if (!editingBible) return;
        await dbService.saveStoryBible(editingBible);
        refreshBibles();
        setEditingBible(null);
    };
    
    const handleCreateNew = () => {
        setEditingBible({ id: `new-bible-${Date.now()}`, name: 'New Story Bible', description: '', lore: [], scribeData: { scenes: [] }});
    };

    const handleDelete = async (id: string) => {
        if (window.confirm('Delete this story bible template?')) {
            await dbService.deleteStoryBible(id);
            refreshBibles();
        }
    };

    const handleLoreSave = (loreEntity: Omit<StoryBible['lore'][0], 'projectId' | 'createdAt' | 'updatedAt'>) => {
        if (!editingBible) return;
        const existingIndex = editingBible.lore.findIndex(l => l.id === loreEntity.id);
        let newLore = [...editingBible.lore];
        if (existingIndex > -1) {
            newLore[existingIndex] = loreEntity;
        } else {
            newLore.push(loreEntity);
        }
        setEditingBible({ ...editingBible, lore: newLore });
        setEditingLore(null);
        setIsCreatingNew(false);
    };

    const handleLoreDelete = (id: string) => {
        if (!editingBible) return;
        setEditingBible({ ...editingBible, lore: editingBible.lore.filter(l => l.id !== id) });
    };

    if (editingBible) {
        return (
            <div>
                 { (editingLore || isCreatingNew) && <LoreEditorModal loreEntity={editingLore} onClose={() => { setEditingLore(null); setIsCreatingNew(false); }} onSave={handleLoreSave} /> }
                <button onClick={() => setEditingBible(null)} className="text-sm text-yellow-400 mb-4">&larr; Back to Bible List</button>
                <div className="space-y-4 p-4 bg-gray-700/30 rounded-lg">
                    <input value={editingBible.name} onChange={e => setEditingBible({...editingBible, name: e.target.value})} placeholder="Bible Name" className="w-full bg-gray-800 p-2 rounded-md text-lg font-bold"/>
                    <textarea value={editingBible.description} onChange={e => setEditingBible({...editingBible, description: e.target.value})} placeholder="Description" rows={2} className="w-full bg-gray-800 p-2 rounded-md text-sm"/>
                    
                    <div className="p-3 bg-gray-900/30 rounded-md">
                        <div className="flex justify-between items-center mb-2">
                            <h4 className="font-semibold">Lore Entities</h4>
                            <button onClick={() => setIsCreatingNew(true)} className="flex items-center gap-1 text-xs bg-yellow-600/50 px-2 py-1 rounded hover:bg-yellow-600"><Plus size={14}/> Add</button>
                        </div>
                        <div className="space-y-1 max-h-60 overflow-y-auto">
                            {editingBible.lore.map(l => (
                                <div key={l.id} className="flex justify-between items-center bg-gray-800 p-2 rounded">
                                    <span className="text-sm">{l.name} ({l.doc_type})</span>
                                    <div className="flex gap-2">
                                        <button onClick={() => setEditingLore(l)}><Edit size={14} className="text-gray-400 hover:text-white"/></button>
                                        <button onClick={() => handleLoreDelete(l.id)}><Trash2 size={14} className="text-gray-400 hover:text-red-400"/></button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="p-3 bg-gray-900/30 rounded-md">
                        <h4 className="font-semibold mb-2">Scribe Data (JSON)</h4>
                        <textarea value={JSON.stringify(editingBible.scribeData, null, 2)} onChange={e => {
                            try { setEditingBible({...editingBible, scribeData: JSON.parse(e.target.value)}) } catch(err) {}
                        }} rows={8} className="w-full bg-gray-800 p-2 rounded-md font-mono text-xs"/>
                    </div>
                    
                    <button onClick={handleSaveBible} className="w-full bg-yellow-600 p-2 rounded-md hover:bg-yellow-500 font-semibold flex items-center justify-center gap-2">
                        <Save size={16}/> Save Story Bible
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div>
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-bold flex items-center gap-2"><BookCopy /> Story Bible Templates</h3>
                <button onClick={handleCreateNew} className="bg-yellow-600 hover:bg-yellow-500 text-white font-semibold py-1 px-3 rounded-md">Create New</button>
            </div>
            <div className="space-y-2">
                {bibles.map(bible => (
                    <div key={bible.id} className="bg-gray-700/50 p-3 rounded-md flex justify-between items-start">
                        <div>
                            <p className="font-bold">{bible.name}</p>
                            <p className="text-xs text-gray-400">{bible.description}</p>
                        </div>
                        <div className="flex gap-3">
                            <button onClick={() => setEditingBible(bibles.find(b => b.id === bible.id) || null)} className="p-1.5 text-gray-400 hover:text-white"><Edit size={16} /></button>
                            <button onClick={() => handleDelete(bible.id)} className="p-1.5 text-gray-400 hover:text-red-400"><Trash2 size={16} /></button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

const PublicAssetsManager: React.FC = () => {
    const [collections, setCollections] = useState<PublicAssetCollection[]>([]);
    const [formState, setFormState] = useState({ file: null as File | null, name: '', theme: '', category: '' });
    const [isLoading, setIsLoading] = useState(false);

    const refreshAssets = useCallback(() => {
        dbService.getPublicAssets().then(setCollections);
    }, []);

    useEffect(() => { refreshAssets(); }, [refreshAssets]);

    const handleUpload = async (e: React.FormEvent) => {
        e.preventDefault();
        const { file, name, theme, category } = formState;
        if (!file || !name || !theme || !category) return;

        setIsLoading(true);
        const reader = new FileReader();
        reader.onloadend = async () => {
            const base64 = reader.result as string;
            const newAsset: PublicAsset = { name, url: base64 };
            
            let collection = collections.find(c => c.id === theme);
            if (collection) {
                const categoryItems = collection.categories[category] || [];
                collection.categories[category] = [...categoryItems, newAsset];
            } else {
                collection = { id: theme, theme, categories: { [category]: [newAsset] }};
            }
            await dbService.savePublicAssetCollection(collection);
            refreshAssets();
            setFormState({ file: null, name: '', theme: '', category: '' });
            (document.getElementById('public-asset-upload') as HTMLInputElement).value = '';
            setIsLoading(false);
        };
        reader.readAsDataURL(file);
    };

    const themes = collections.map(c => c.theme);
    const categories = [...new Set(collections.flatMap(c => Object.keys(c.categories)))];

    return (
        <div>
            <h3 className="text-xl font-bold mb-4 flex items-center gap-2"><PackagePlus /> Public Map Assets</h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <form onSubmit={handleUpload} className="space-y-3 p-4 bg-gray-700/50 rounded-lg">
                    <h4 className="font-semibold">Upload New Asset</h4>
                    <input id="public-asset-upload" type="file" required onChange={e => setFormState({...formState, file: e.target.files?.[0] || null})} className="w-full bg-gray-800 p-2 rounded-md text-sm file:mr-4 file:py-1 file:px-2 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-yellow-600 file:text-white" />
                    <input value={formState.name} onChange={e => setFormState({...formState, name: e.target.value})} placeholder="Asset Name" required className="w-full bg-gray-800 p-2 rounded-md text-sm"/>
                    <input value={formState.theme} onChange={e => setFormState({...formState, theme: e.target.value})} placeholder="Theme (e.g., Fantasy)" required list="themes-datalist" className="w-full bg-gray-800 p-2 rounded-md text-sm"/>
                    <datalist id="themes-datalist">{themes.map(t => <option key={t} value={t} />)}</datalist>
                    <input value={formState.category} onChange={e => setFormState({...formState, category: e.target.value})} placeholder="Category (e.g., Props)" required list="categories-datalist" className="w-full bg-gray-800 p-2 rounded-md text-sm"/>
                    <datalist id="categories-datalist">{categories.map(c => <option key={c} value={c} />)}</datalist>
                    <button type="submit" disabled={isLoading} className="w-full bg-yellow-600 p-2 rounded-md hover:bg-yellow-500 font-semibold flex items-center justify-center gap-2">
                        {isLoading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16}/>} Upload Asset
                    </button>
                </form>
                <div className="max-h-96 overflow-y-auto pr-2">
                    {collections.map(collection => (
                        <div key={collection.id} className="mb-4">
                            <h4 className="font-bold text-lg">{collection.theme}</h4>
                            {Object.entries(collection.categories).map(([category, assets]) => (
                                <div key={category} className="ml-4 mt-2">
                                    <h5 className="font-semibold text-gray-400">{category}</h5>
                                    <div className="grid grid-cols-4 gap-2 mt-1">
                                        {(assets as PublicAsset[]).map(asset => (
                                            <div key={asset.name} title={asset.name} className="aspect-square bg-gray-700 p-1 rounded-sm"><img src={asset.url} className="w-full h-full object-contain" /></div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

const RichTextEditor: React.FC<{ value: string; onChange: (value: string) => void }> = ({ value, onChange }) => {
    const editorRef = useRef<HTMLDivElement>(null);

    const handleExecCommand = (command: string, arg?: string) => {
        document.execCommand(command, false, arg);
        if (editorRef.current) {
            onChange(editorRef.current.innerHTML);
        }
    };

    const handleInput = (e: React.FormEvent<HTMLDivElement>) => {
        onChange((e.target as HTMLDivElement).innerHTML);
    };

    return (
        <div>
            <div className="flex items-center gap-2 mb-2 p-2 bg-gray-900 rounded-md border border-gray-600">
                <button type="button" onClick={() => handleExecCommand('bold')} className="font-bold w-8 h-8 hover:bg-gray-700 rounded" title="Bold">B</button>
                <button type="button" onClick={() => handleExecCommand('italic')} className="italic w-8 h-8 hover:bg-gray-700 rounded" title="Italic">I</button>
                <button type="button" onClick={() => handleExecCommand('insertUnorderedList')} className="w-8 h-8 hover:bg-gray-700 rounded" title="Unordered List">UL</button>
                <button type="button" onClick={() => handleExecCommand('insertOrderedList')} className="w-8 h-8 hover:bg-gray-700 rounded" title="Ordered List">OL</button>
                <button type="button" onClick={() => handleExecCommand('formatBlock', '<h4>')} className="w-8 h-8 hover:bg-gray-700 rounded text-sm" title="Heading 4">H4</button>
                 <button type="button" onClick={() => handleExecCommand('formatBlock', '<p>')} className="w-8 h-8 hover:bg-gray-700 rounded text-sm" title="Paragraph">P</button>
            </div>
            <div
                ref={editorRef}
                contentEditable
                onInput={handleInput}
                dangerouslySetInnerHTML={{ __html: value }}
                className="w-full bg-gray-800 p-3 rounded-md mt-1 min-h-[250px] focus:outline-none focus:ring-2 focus:ring-yellow-500"
            />
        </div>
    );
};

const HelpArticlesManager: React.FC = () => {
    const [allContent, setAllContent] = useState<HelpContentData[]>([]);
    const [editingState, setEditingState] = useState<Record<string, HelpContentData>>({});
    const [expandedId, setExpandedId] = useState<string | null>(null);

    const refreshContent = useCallback(() => {
        dbService.getAllHelpContent().then(data => {
            const sortedData = data.sort((a, b) => a.id.localeCompare(b.id));
            setAllContent(sortedData);
            setEditingState(sortedData.reduce((acc, item) => ({ ...acc, [item.id]: item }), {}));
        });
    }, []);

    useEffect(() => { refreshContent(); }, [refreshContent]);

    const handleFieldChange = (id: string, field: keyof HelpContentData, value: string) => {
        setEditingState(prev => ({
            ...prev,
            [id]: { ...prev[id], [field]: value }
        }));
    };

    const handleSave = async (id: string) => {
        const contentToSave = editingState[id];
        if (contentToSave) {
            await dbService.saveHelpContent(contentToSave);
            alert(`Saved help content for ${id}`);
            dbService.saveAuditLog({ id: `log-${Date.now()}`, timestamp: new Date(), action: 'CONTENT_UPDATE', adminUser: 'admin', details: `Updated help article: ${id}` });
        }
    };
    
    return (
        <div>
            <div className="space-y-2">
                {allContent.map(item => (
                    <div key={item.id} className="bg-gray-700/50 rounded-lg">
                        <button onClick={() => setExpandedId(expandedId === item.id ? null : item.id)} className="w-full p-3 text-left font-semibold flex justify-between items-center">
                            <span>{item.id} - {editingState[item.id]?.title}</span>
                            <span>{expandedId === item.id ? 'Collapse' : 'Expand'}</span>
                        </button>
                        {expandedId === item.id && editingState[item.id] && (
                            <div className="p-4 border-t border-gray-600 space-y-3">
                                <div>
                                    <label className="text-sm text-gray-400">Title</label>
                                    <input 
                                        value={editingState[item.id].title}
                                        onChange={e => handleFieldChange(item.id, 'title', e.target.value)}
                                        className="w-full bg-gray-800 p-2 rounded-md mt-1"
                                    />
                                </div>
                                <div>
                                    <label className="text-sm text-gray-400">Content</label>
                                     <RichTextEditor
                                        value={editingState[item.id].content}
                                        onChange={html => handleFieldChange(item.id, 'content', html)}
                                    />
                                </div>
                                <button onClick={() => handleSave(item.id)} className="bg-yellow-600 hover:bg-yellow-500 text-white font-semibold py-1 px-3 rounded-md flex items-center gap-2">
                                    <Save size={16} /> Save
                                </button>
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
};

const AnnouncementsManager: React.FC = () => {
    const [announcements, setAnnouncements] = useState<{ id: string; title: string; content: string; level: 'info' | 'warning' | 'critical'; active: boolean; date: Date }[]>([]);
    const [formState, setFormState] = useState<{ id?: string; title: string; content: string; level: 'info' | 'warning' | 'critical'; active: boolean }>({
        title: '', content: '', level: 'info', active: true
    });
    const [isCreating, setIsCreating] = useState(false);

    useEffect(() => {
        const saved = localStorage.getItem('admin_announcements');
        if (saved) {
            setAnnouncements(JSON.parse(saved).map((a: any) => ({...a, date: new Date(a.date)})));
        }
    }, []);

    const saveAnnouncements = (newAnnouncements: typeof announcements) => {
        setAnnouncements(newAnnouncements);
        localStorage.setItem('admin_announcements', JSON.stringify(newAnnouncements));
    };

    const handleCreate = () => {
        const newAnnouncement = {
            id: `ann-${Date.now()}`,
            title: formState.title,
            content: formState.content,
            level: formState.level,
            active: formState.active,
            date: new Date()
        };
        saveAnnouncements([newAnnouncement, ...announcements]);
        setIsCreating(false);
        setFormState({ title: '', content: '', level: 'info', active: true });
    };
    
    const handleDelete = (id: string) => {
        saveAnnouncements(announcements.filter(a => a.id !== id));
    }

    const toggleActive = (id: string) => {
        saveAnnouncements(announcements.map(a => a.id === id ? { ...a, active: !a.active } : a));
    }

    const activeAnnouncements = announcements.filter(a => a.active);

    return (
        <div className="space-y-4">
            {isCreating && (
                <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
                    <div className="bg-gray-800 rounded-xl border border-gray-600 w-full max-w-lg p-6 space-y-4">
                        <h3 className="font-bold text-lg">Create Announcement</h3>
                        <input value={formState.title} onChange={e => setFormState({...formState, title: e.target.value})} placeholder="Title" className="w-full bg-gray-700 p-2 rounded-md" />
                        <select value={formState.level} onChange={e => setFormState({...formState, level: e.target.value as any})} className="w-full bg-gray-700 p-2 rounded-md">
                            <option value="info">Info (Blue)</option>
                            <option value="warning">Warning (Yellow)</option>
                            <option value="critical">Critical (Red)</option>
                        </select>
                        <textarea value={formState.content} onChange={e => setFormState({...formState, content: e.target.value})} placeholder="Content message..." rows={3} className="w-full bg-gray-700 p-2 rounded-md" />
                        <div className="flex items-center gap-2">
                            <input type="checkbox" checked={formState.active} onChange={e => setFormState({...formState, active: e.target.checked})} className="h-4 w-4 rounded bg-gray-700 border-gray-600 text-indigo-500" />
                            <label>Active immediately</label>
                        </div>
                        <div className="flex justify-end gap-2 pt-4">
                            <button onClick={() => setIsCreating(false)} className="bg-gray-700 px-3 py-1 rounded-md hover:bg-gray-600">Cancel</button>
                            <button onClick={handleCreate} disabled={!formState.title || !formState.content} className="bg-indigo-600 px-3 py-1 rounded-md hover:bg-indigo-500 disabled:opacity-50">Create</button>
                        </div>
                    </div>
                </div>
            )}

            <div className="flex justify-between items-center">
                 <h4 className="font-semibold">Announcements History</h4>
                 <button onClick={() => setIsCreating(true)} className="flex items-center gap-1 text-sm bg-indigo-600 text-white px-3 py-1 rounded hover:bg-indigo-500"><Plus size={14}/> Create</button>
            </div>
            
            {activeAnnouncements.length > 0 && (
                <div className="p-3 bg-gray-900/50 rounded-lg border border-gray-700">
                    <h5 className="text-sm text-gray-400 mb-2">Active Banner Preview:</h5>
                    <div className="space-y-2">
                        {activeAnnouncements.map(a => (
                             <div key={a.id} className={`p-3 rounded-md flex items-center gap-3 ${a.level === 'info' ? 'bg-blue-900/50 text-blue-100' : a.level === 'warning' ? 'bg-yellow-900/50 text-yellow-100' : 'bg-red-900/50 text-red-100'}`}>
                                {a.level === 'info' ? <Info size={18}/> : <AlertTriangle size={18}/>}
                                <div>
                                    <p className="font-semibold">{a.title}</p>
                                    <p className="text-sm opacity-90">{a.content}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <div className="space-y-2">
                {announcements.map(a => (
                    <div key={a.id} className="flex justify-between items-center bg-gray-700/50 p-3 rounded-md">
                        <div>
                            <p className="font-semibold">{a.title} <span className="text-xs font-normal text-gray-400 ml-2">{new Date(a.date).toLocaleDateString()}</span></p>
                            <span className={`text-xs uppercase px-2 py-0.5 rounded-full ${a.level === 'info' ? 'bg-blue-900 text-blue-300' : a.level === 'warning' ? 'bg-yellow-900 text-yellow-300' : 'bg-red-900 text-red-300'}`}>{a.level}</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <button onClick={() => toggleActive(a.id)} className={`text-sm px-2 py-1 rounded ${a.active ? 'bg-green-800 text-green-100' : 'bg-gray-800 text-gray-400'}`}>
                                {a.active ? 'Active' : 'Inactive'}
                            </button>
                            <button onClick={() => handleDelete(a.id)} className="p-1 text-gray-400 hover:text-red-400"><Trash2 size={14}/></button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

const PromptTemplatesManager: React.FC = () => {
    // Static list for demo purposes, as requested.
    const templates = [
        { id: 'tpl-1', name: 'Adventure Scribe Default', prompt: 'Generate a multi-step quest outline based on the following lore parameters...', category: 'Quest' },
        { id: 'tpl-2', name: 'NPC Profile Generator', prompt: 'Create a detailed NPC profile including name, backstory, secret, and personality traits...', category: 'NPC' },
        { id: 'tpl-3', name: 'World Building Engine Base', prompt: 'You are a world-building AI. Based on the seed provided, generate a cohesive world overview, geography, history, and factions...', category: 'World' },
    ];
    
    return (
        <div className="space-y-4">
            <div className="flex justify-between items-center">
                 <h4 className="font-semibold">System Prompt Templates</h4>
            </div>
            <p className="text-sm text-gray-400">Manage the base system prompts used by specific generator tools.</p>
            <div className="space-y-3">
                {templates.map(t => (
                    <div key={t.id} className="bg-gray-700/50 p-4 rounded-md border border-gray-700">
                        <div className="flex justify-between items-start mb-2">
                            <div>
                                <h5 className="font-bold">{t.name}</h5>
                                <span className="text-xs bg-gray-600 px-2 py-0.5 rounded-full">{t.category}</span>
                            </div>
                             <button className="p-1 text-gray-400 hover:text-white cursor-not-allowed" title="Editing disabled in demo"><Edit size={16} /></button>
                        </div>
                        <div className="bg-gray-900/50 p-2 rounded-md text-xs text-gray-400 font-mono max-h-24 overflow-y-auto">
                            {t.prompt}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

const ContentManager: React.FC = () => {
    const [activeSubTab, setActiveSubTab] = useState<'help' | 'announcements' | 'templates'>('help');

    return (
        <div>
            <h3 className="text-xl font-bold mb-4 flex items-center gap-2"><FileText /> Content Management</h3>
            
            <div className="flex space-x-2 mb-6 p-1 bg-gray-800 rounded-lg w-fit">
                <button onClick={() => setActiveSubTab('help')} className={`px-4 py-2 rounded-md text-sm flex items-center gap-2 ${activeSubTab === 'help' ? 'bg-yellow-600 text-white' : 'text-gray-400 hover:text-white'}`}>
                    <HelpCircle size={14}/> Help Articles
                </button>
                <button onClick={() => setActiveSubTab('announcements')} className={`px-4 py-2 rounded-md text-sm flex items-center gap-2 ${activeSubTab === 'announcements' ? 'bg-yellow-600 text-white' : 'text-gray-400 hover:text-white'}`}>
                    <Megaphone size={14}/> Announcements
                </button>
                <button onClick={() => setActiveSubTab('templates')} className={`px-4 py-2 rounded-md text-sm flex items-center gap-2 ${activeSubTab === 'templates' ? 'bg-yellow-600 text-white' : 'text-gray-400 hover:text-white'}`}>
                    <FileCode size={14}/> Prompt Templates
                </button>
            </div>

            <div className="bg-gray-800 p-6 rounded-lg border border-gray-700">
                {activeSubTab === 'help' && <HelpArticlesManager />}
                {activeSubTab === 'announcements' && <AnnouncementsManager />}
                {activeSubTab === 'templates' && <PromptTemplatesManager />}
            </div>
        </div>
    );
};

const ModerationQueue: React.FC = () => {
    const [queue, setQueue] = useState<ModerationItem[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    const fetchQueue = useCallback(async () => {
        setIsLoading(true);
        const items = await dbService.getModerationQueue();
        setQueue(items.filter(item => item.status === 'pending'));
        setIsLoading(false);
    }, []);

    useEffect(() => {
        fetchQueue();
    }, [fetchQueue]);

    const handleAction = async (item: ModerationItem, status: 'approved' | 'rejected') => {
        await dbService.updateModerationItem({ ...item, status });
        await dbService.saveAuditLog({ id: `log-${Date.now()}`, timestamp: new Date(), action: status === 'approved' ? 'MOD_APPROVE' : 'MOD_REJECT', adminUser: 'admin', details: `Moderated item ${item.id}: ${status}`, targetId: item.id });
        fetchQueue();
    };

    if (isLoading) {
        return <div className="p-8 text-center"><Loader2 className="animate-spin h-8 w-8 mx-auto text-yellow-400" /></div>;
    }

    return (
        <div>
            <h3 className="text-xl font-bold mb-4 flex items-center gap-2"><ShieldCheck /> Moderation Queue</h3>
            {queue.length === 0 ? (
                <div className="p-8 text-center text-gray-500 bg-gray-800 rounded-lg border border-gray-700">
                    <CheckCircle size={32} className="mx-auto mb-2 text-green-500" />
                    <p>Queue is empty. Good job!</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {queue.map(item => (
                        <div key={item.id} className="bg-gray-800 rounded-lg border border-gray-700 p-4 flex gap-4">
                             {item.imageUrl && (
                                <div className="w-32 h-32 flex-shrink-0 bg-gray-900 rounded-md overflow-hidden">
                                    <img src={item.imageUrl} alt="Submission preview" className="w-full h-full object-cover" />
                                </div>
                            )}
                            <div className="flex-grow flex flex-col justify-between">
                                <div>
                                    <div className="flex justify-between items-start">
                                        <h4 className="font-bold text-white">{item.contentSummary}</h4>
                                        <span className="text-xs bg-gray-700 px-2 py-1 rounded-full uppercase">{item.type}</span>
                                    </div>
                                    <p className="text-xs text-gray-400 mt-1">Submitted by: {item.submittedBy}</p>
                                    <p className="text-xs text-gray-400">{new Date(item.submittedAt).toLocaleString()}</p>
                                </div>
                                <div className="flex gap-2 mt-4">
                                    <button onClick={() => handleAction(item, 'approved')} className="flex-1 bg-green-600 hover:bg-green-500 text-white font-semibold py-2 rounded-md flex items-center justify-center gap-2">
                                        <CheckCircle size={16} /> Approve
                                    </button>
                                    <button onClick={() => handleAction(item, 'rejected')} className="flex-1 bg-red-600 hover:bg-red-500 text-white font-semibold py-2 rounded-md flex items-center justify-center gap-2">
                                        <XCircle size={16} /> Reject
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

const AuditLogViewer: React.FC = () => {
    const [logs, setLogs] = useState<AuditLog[]>([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterAction, setFilterAction] = useState('');

    useEffect(() => {
        const fetchLogs = async () => {
            const allLogs = await dbService.getAuditLogs();
            setLogs(allLogs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));
        };
        fetchLogs();
    }, []);

    const filteredLogs = logs.filter(log => 
        (searchTerm === '' || log.details.toLowerCase().includes(searchTerm.toLowerCase()) || log.adminUser.toLowerCase().includes(searchTerm.toLowerCase())) &&
        (filterAction === '' || log.action === filterAction)
    );

    const uniqueActions = [...new Set(logs.map(log => log.action))];

    return (
        <div>
            <h3 className="text-xl font-bold mb-4 flex items-center gap-2"><ClipboardList /> Audit Logs</h3>
            <div className="flex gap-4 mb-4">
                <input 
                    type="text" 
                    placeholder="Search logs..." 
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    className="flex-grow bg-gray-900 border border-gray-700 rounded-lg p-2 text-sm"
                />
                <select 
                    value={filterAction} 
                    onChange={e => setFilterAction(e.target.value)} 
                    className="bg-gray-900 border border-gray-700 rounded-lg p-2 text-sm w-48"
                >
                    <option value="">All Actions</option>
                    {uniqueActions.map(action => <option key={action} value={action}>{action}</option>)}
                </select>
            </div>
            <div className="bg-gray-800/50 rounded-lg overflow-hidden border border-gray-700 max-h-[500px] overflow-y-auto">
                <table className="w-full text-sm">
                    <thead className="bg-gray-900/50 text-xs uppercase text-gray-400 sticky top-0">
                        <tr>
                            <th className="px-4 py-3 text-left">Timestamp</th>
                            <th className="px-4 py-3 text-left">Action</th>
                            <th className="px-4 py-3 text-left">Admin</th>
                            <th className="px-4 py-3 text-left">Details</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-700">
                        {filteredLogs.map(log => (
                            <tr key={log.id} className="hover:bg-gray-700/30">
                                <td className="px-4 py-3 whitespace-nowrap text-gray-400 font-mono text-xs">{new Date(log.timestamp).toLocaleString()}</td>
                                <td className="px-4 py-3 font-medium text-yellow-400">{log.action}</td>
                                <td className="px-4 py-3">{log.adminUser}</td>
                                <td className="px-4 py-3 text-gray-300">{log.details}</td>
                            </tr>
                        ))}
                         {filteredLogs.length === 0 && (
                            <tr>
                                <td colSpan={4} className="p-8 text-center text-gray-500">No logs found matching criteria.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

const PagesManager: React.FC = () => {
    const [pages, setPages] = useState<Page[]>([]);
    const [editingPage, setEditingPage] = useState<Page | null>(null);
    const [isCreating, setIsCreating] = useState(false);
    const [isEditing, setIsEditing] = useState(false);

    const fetchPages = useCallback(async () => {
        const allPages = await dbService.getPages();
        setPages(allPages);
    }, []);

    useEffect(() => {
        fetchPages();
    }, [fetchPages]);

    const handleCreate = () => {
        const newPage: Page = {
            id: `page-${Date.now()}`,
            title: '',
            slug: '',
            content: '',
            status: 'draft',
            createdAt: new Date(),
            updatedAt: new Date(),
        };
        setEditingPage(newPage);
        setIsCreating(true);
    };

    const handleEdit = (page: Page) => {
        setEditingPage(page);
        setIsEditing(true);
    };

    const handleDelete = async (id: string) => {
        if (window.confirm('Are you sure you want to delete this page?')) {
            await dbService.deletePage(id);
            fetchPages();
        }
    };

    const handleSave = async () => {
        if (editingPage) {
            await dbService.savePage({ ...editingPage, updatedAt: new Date() });
            fetchPages();
            setIsCreating(false);
            setIsEditing(false);
            setEditingPage(null);
        }
    };

    if (isCreating || isEditing) {
        return (
            <div className="space-y-4">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold">{isCreating ? 'Create New Page' : 'Edit Page'}</h3>
                    <button onClick={() => { setIsCreating(false); setIsEditing(false); setEditingPage(null); }} className="text-gray-400 hover:text-white">
                        <X size={20} />
                    </button>
                </div>
                {editingPage && (
                    <div className="space-y-3">
                        <input
                            type="text"
                            value={editingPage.title}
                            onChange={e => setEditingPage({ ...editingPage, title: e.target.value })}
                            placeholder="Page Title"
                            className="w-full bg-gray-700 p-2 rounded-md text-sm"
                        />
                        <input
                            type="text"
                            value={editingPage.slug}
                            onChange={e => setEditingPage({ ...editingPage, slug: e.target.value.toLowerCase().replace(/\s+/g, '-') })}
                            placeholder="slug-for-url"
                            className="w-full bg-gray-700 p-2 rounded-md text-sm"
                        />
                        <select
                            value={editingPage.status}
                            onChange={e => setEditingPage({ ...editingPage, status: e.target.value as 'published' | 'draft' })}
                            className="w-full bg-gray-700 p-2 rounded-md text-sm"
                        >
                            <option value="draft">Draft</option>
                            <option value="published">Published</option>
                        </select>
                        <RichTextEditor
                            value={editingPage.content}
                            onChange={content => setEditingPage({ ...editingPage, content })}
                        />
                        <button onClick={handleSave} className="w-full bg-yellow-600 p-2 rounded-md hover:bg-yellow-500 font-semibold flex items-center justify-center gap-2">
                            <Save size={16} /> Save Page
                        </button>
                    </div>
                )}
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <div className="flex justify-between items-center">
                <h4 className="font-semibold">Custom Pages</h4>
                <button onClick={handleCreate} className="flex items-center gap-1 text-sm bg-indigo-600 text-white px-3 py-1 rounded hover:bg-indigo-500"><Plus size={14}/> New Page</button>
            </div>
            <p className="text-sm text-gray-400">Create standalone pages with custom content accessible via unique URLs.</p>
            <div className="space-y-2 max-h-96 overflow-y-auto">
                {pages.map(page => (
                    <div key={page.id} className="flex justify-between items-center bg-gray-700/50 p-3 rounded-md">
                        <div>
                            <p className="font-semibold">{page.title} <span className="text-xs text-gray-400 font-normal ml-1">/{page.slug}</span></p>
                            <span className={`text-xs uppercase px-2 py-0.5 rounded-full ${page.status === 'published' ? 'bg-green-900 text-green-300' : 'bg-gray-800 text-gray-400'}`}>{page.status}</span>
                        </div>
                        <div className="flex gap-2">
                            <button onClick={() => handleEdit(page)} className="p-1 text-gray-400 hover:text-white"><Edit size={14} /></button>
                            <button onClick={() => handleDelete(page.id)} className="p-1 text-gray-400 hover:text-red-400"><Trash2 size={14} /></button>
                        </div>
                    </div>
                ))}
                {pages.length === 0 && <p className="text-gray-500 text-center py-4">No custom pages yet.</p>}
            </div>
        </div>
    );
};

const NavigationManager: React.FC = () => {
    const [layoutConfig, setLayoutConfig] = useState<LayoutConfig | null>(null);
    const [editingLink, setEditingLink] = useState<SidebarLinkConfig | null>(null);
    const [isAdding, setIsAdding] = useState(false);
    const [pickingIconFor, setPickingIconFor] = useState<SidebarLinkConfig | null>(null);

    const refreshLayout = useCallback(async () => {
        const config = await dbService.getLayoutConfig();
        if (config) setLayoutConfig(config);
    }, []);

    useEffect(() => { refreshLayout(); }, [refreshLayout]);

    const handleSaveLink = async (link: SidebarLinkConfig) => {
        if (!layoutConfig) return;
        let newLinks = [...layoutConfig.sidebarLinks];
        const index = newLinks.findIndex(l => l.id === link.id);
        if (index > -1) {
            newLinks[index] = link;
        } else {
            newLinks.push(link);
        }
        await dbService.saveLayoutConfig({ ...layoutConfig, sidebarLinks: newLinks });
        localStorage.setItem('chimera-layout-updated', Date.now().toString());
        refreshLayout();
        setEditingLink(null);
        setIsAdding(false);
    };

    const handleDeleteLink = async (id: string) => {
        if (!layoutConfig) return;
        if (window.confirm('Remove this link from the sidebar?')) {
            const newLinks = layoutConfig.sidebarLinks.filter(l => l.id !== id);
            await dbService.saveLayoutConfig({ ...layoutConfig, sidebarLinks: newLinks });
            localStorage.setItem('chimera-layout-updated', Date.now().toString());
            refreshLayout();
        }
    };

    const handleMoveLink = async (index: number, direction: 'up' | 'down') => {
        if (!layoutConfig) return;
        const newLinks = [...layoutConfig.sidebarLinks];
        const targetIndex = direction === 'up' ? index - 1 : index + 1;
        if (targetIndex >= 0 && targetIndex < newLinks.length) {
            [newLinks[index], newLinks[targetIndex]] = [newLinks[targetIndex], newLinks[index]];
            await dbService.saveLayoutConfig({ ...layoutConfig, sidebarLinks: newLinks });
            localStorage.setItem('chimera-layout-updated', Date.now().toString());
            refreshLayout();
        }
    };

    return (
        <div className="space-y-4">
             {pickingIconFor && (
                <IconPicker 
                    onSelect={(iconName) => {
                        if (editingLink && pickingIconFor.id === editingLink.id) {
                            setEditingLink({...editingLink, icon: iconName});
                        }
                        setPickingIconFor(null);
                    }}
                    onClose={() => setPickingIconFor(null)}
                />
            )}
            <div className="flex justify-between items-center">
                <h4 className="font-semibold">Sidebar Navigation</h4>
                <button onClick={() => {
                    const newLink: SidebarLinkConfig = { id: `link-${Date.now()}`, title: '', path: '', icon: 'link', section: 'main' };
                    setEditingLink(newLink);
                    setIsAdding(true);
                }} className="flex items-center gap-1 text-sm bg-indigo-600 text-white px-3 py-1 rounded hover:bg-indigo-500"><Plus size={14}/> Add Link</button>
            </div>
            <div className="space-y-2 max-h-96 overflow-y-auto">
                {layoutConfig?.sidebarLinks.map((link, index) => (
                    <div key={link.id} className="flex justify-between items-center bg-gray-700/50 p-3 rounded-md">
                        {editingLink?.id === link.id ? (
                            <div className="flex flex-col gap-2 w-full">
                                <div className="flex gap-2">
                                    <input value={editingLink.title} onChange={e => setEditingLink({...editingLink, title: e.target.value})} placeholder="Title" className="bg-gray-800 p-1 rounded text-sm flex-grow"/>
                                    <input value={editingLink.path} onChange={e => setEditingLink({...editingLink, path: e.target.value})} placeholder="Path (/p/slug)" className="bg-gray-800 p-1 rounded text-sm flex-grow"/>
                                </div>
                                <div className="flex gap-2">
                                     <button onClick={() => setPickingIconFor(editingLink)} className="p-1 bg-gray-800 rounded flex items-center gap-1 text-sm">
                                        <Icon name={editingLink.icon as any} size={16}/> Icon
                                    </button>
                                    <select value={editingLink.section} onChange={e => setEditingLink({...editingLink, section: e.target.value as any})} className="bg-gray-800 p-1 rounded text-sm">
                                        <option value="main">Main</option>
                                        <option value="oracle">Oracle</option>
                                        <option value="publishing">Publishing</option>
                                    </select>
                                    <button onClick={() => handleSaveLink(editingLink)} className="bg-green-600 text-white px-2 py-1 rounded text-xs">Save</button>
                                    <button onClick={() => { setEditingLink(null); setIsAdding(false); }} className="bg-gray-600 text-white px-2 py-1 rounded text-xs">Cancel</button>
                                </div>
                            </div>
                        ) : (
                            <>
                                <div className="flex items-center gap-2">
                                    <Icon name={link.icon as any} size={16} className="text-gray-400"/>
                                    <div>
                                        <p className="font-semibold text-sm">{link.title}</p>
                                        <p className="text-xs text-gray-400">{link.path}</p>
                                    </div>
                                </div>
                                <div className="flex gap-1">
                                    <button onClick={() => handleMoveLink(index, 'up')} disabled={index === 0} className="p-1 text-gray-400 hover:text-white disabled:opacity-30">↑</button>
                                    <button onClick={() => handleMoveLink(index, 'down')} disabled={index === layoutConfig.sidebarLinks.length - 1} className="p-1 text-gray-400 hover:text-white disabled:opacity-30">↓</button>
                                    <button onClick={() => setEditingLink(link)} className="p-1 text-gray-400 hover:text-white"><Edit size={14} /></button>
                                    <button onClick={() => handleDeleteLink(link.id)} className="p-1 text-gray-400 hover:text-red-400"><Trash2 size={14} /></button>
                                </div>
                            </>
                        )}
                    </div>
                ))}
            </div>
             {isAdding && editingLink && editingLink.id && !layoutConfig?.sidebarLinks.find(l => l.id === editingLink.id) && (
                 <div className="bg-gray-700/50 p-3 rounded-md mt-2">
                    <h4 className="font-semibold mb-2 text-sm">New Link</h4>
                    <div className="flex flex-col gap-2 w-full">
                        <div className="flex gap-2">
                            <input value={editingLink.title} onChange={e => setEditingLink({...editingLink, title: e.target.value})} placeholder="Title" className="bg-gray-800 p-1 rounded text-sm flex-grow"/>
                            <input value={editingLink.path} onChange={e => setEditingLink({...editingLink, path: e.target.value})} placeholder="Path (/p/slug)" className="bg-gray-800 p-1 rounded text-sm flex-grow"/>
                        </div>
                        <div className="flex gap-2">
                                <button onClick={() => setPickingIconFor(editingLink)} className="p-1 bg-gray-800 rounded flex items-center gap-1 text-sm">
                                <Icon name={editingLink.icon as any} size={16}/> Icon
                            </button>
                            <select value={editingLink.section} onChange={e => setEditingLink({...editingLink, section: e.target.value as any})} className="bg-gray-800 p-1 rounded text-sm">
                                <option value="main">Main</option>
                                <option value="oracle">Oracle</option>
                                <option value="publishing">Publishing</option>
                            </select>
                            <button onClick={() => handleSaveLink(editingLink)} className="bg-green-600 text-white px-2 py-1 rounded text-xs">Create</button>
                            <button onClick={() => { setEditingLink(null); setIsAdding(false); }} className="bg-gray-600 text-white px-2 py-1 rounded text-xs">Cancel</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};


const CMSManager: React.FC = () => {
    const [activeSubTab, setActiveSubTab] = useState<'pages' | 'navigation'>('pages');

    return (
        <div>
            <h3 className="text-xl font-bold mb-4 flex items-center gap-2"><Layout /> CMS Management</h3>
            
            <div className="flex space-x-2 mb-6 p-1 bg-gray-800 rounded-lg w-fit">
                <button onClick={() => setActiveSubTab('pages')} className={`px-4 py-2 rounded-md text-sm flex items-center gap-2 ${activeSubTab === 'pages' ? 'bg-yellow-600 text-white' : 'text-gray-400 hover:text-white'}`}>
                    <FileText size={14}/> Pages
                </button>
                <button onClick={() => setActiveSubTab('navigation')} className={`px-4 py-2 rounded-md text-sm flex items-center gap-2 ${activeSubTab === 'navigation' ? 'bg-yellow-600 text-white' : 'text-gray-400 hover:text-white'}`}>
                    <Menu size={14}/> Navigation
                </button>
            </div>

            <div className="bg-gray-800 p-6 rounded-lg border border-gray-700">
                {activeSubTab === 'pages' && <PagesManager />}
                {activeSubTab === 'navigation' && <NavigationManager />}
            </div>
        </div>
    );
};


const AdminDashboard: React.FC = () => {
    const { logout } = useAuth();
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState('cms'); // Default to CMS for demo

    const handleLogout = () => {
        sessionStorage.removeItem(ADMIN_AUTH_KEY);
        logout();
        navigate('/');
    };
    
    const tabs = [
        { id: 'cms', name: 'CMS', icon: <Layout size={16}/> },
        { id: 'users', name: 'Users', icon: <Users size={16}/> },
        { id: 'analytics', name: 'System Health', icon: <Activity size={16}/> },
        { id: 'moderation', name: 'Moderation', icon: <ShieldCheck size={16}/> },
        { id: 'logs', name: 'Audit Logs', icon: <ClipboardList size={16}/> },
        { id: 'featureFlags', name: 'Feature Flags', icon: <ToggleRight size={16}/> },
        { id: 'config', name: 'App Config', icon: <Settings size={16}/> },
        { id: 'assetForge', name: 'Asset Config', icon: <Wand2 size={16}/> },
        { id: 'content', name: 'Content Management', icon: <FileText size={16}/> },
        { id: 'adminAssets', name: 'Admin Assets', icon: <Image size={16}/> },
        { id: 'publicAssets', name: 'Public Map Assets', icon: <PackagePlus size={16}/> },
        { id: 'storyBibles', name: 'Story Bibles', icon: <BookCopy size={16}/> },
    ];

    const renderContent = () => {
        switch(activeTab) {
            case 'cms': return <CMSManager />;
            case 'users': return <UserManager />;
            case 'analytics': return <SystemHealthDashboard />;
            case 'moderation': return <ModerationQueue />;
            case 'logs': return <AuditLogViewer />;
            case 'featureFlags': return <FeatureFlags />;
            case 'config': return <ConfigManager />;
            case 'assetForge': return <AssetForgeConfigManager />;
            case 'content': return <ContentManager />;
            case 'adminAssets': return <ImageManager />;
            case 'publicAssets': return <PublicAssetsManager />;
            case 'storyBibles': return <StoryBibleManager />;
            default: return null;
        }
    };

    return (
        <div className="min-h-screen bg-gray-900 text-gray-200">
            <header className="bg-gray-800 p-4 flex justify-between items-center border-b border-gray-700">
                <h1 className="text-2xl font-bold text-yellow-400">Admin Dashboard</h1>
                <div>
                    <button onClick={() => navigate('/')} className="text-sm font-medium text-gray-300 hover:text-white mr-4">Main App</button>
                    <button onClick={handleLogout} className="text-sm font-medium text-gray-300 hover:text-white">Logout</button>
                </div>
            </header>
            <main className="p-8">
                <div className="border-b border-gray-700 mb-6">
                    <nav className="flex -mb-px space-x-6 overflow-x-auto pb-1">
                        {tabs.map(tab => (
                            <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`flex items-center gap-2 whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm transition-colors ${activeTab === tab.id ? 'border-yellow-500 text-yellow-400' : 'border-transparent text-gray-400 hover:text-gray-200'}`}>
                                {tab.icon} {tab.name}
                            </button>
                        ))}
                    </nav>
                </div>
                {renderContent()}
            </main>
        </div>
    );
};

export default AdminDashboard;
