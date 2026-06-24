import React, { useState, useEffect, useRef } from 'react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { 
  Plus, 
  Search, 
  Trash2, 
  Edit2, 
  CheckCircle2, 
  Clock, 
  AlertCircle,
  ChevronDown,
  MoreVertical,
  X,
  Save,
  User,
  Key,
  FileText,
  FileCheck,
  Calendar,
  MessageSquare,
  LayoutDashboard,
  Users,
  Settings,
  LogOut,
  Upload,
  TrendingUp,
  PieChart as PieChartIcon,
  BarChart3,
  ArrowRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell,
  Legend
} from 'recharts';

interface Client {
  id: number;
  name: string;
  gstin: string;
  username?: string;
  password?: string;
  filing_frequency?: 'Monthly' | 'Quarterly';
  assignee?: string;
  created_at: string;
}

interface Filing {
  id?: number;
  client_id: number;
  fy: string;
  month: string;
  module: string;
  gstr1_date?: string;
  gstr3b_date?: string;
  pt_date?: string;
  esi_date?: string;
  pf_date?: string;
  tds_date?: string;
  rera_date?: string;
  remarks?: string;
}

const MODULES = [
  { id: 'GST', name: 'GST Returns', icon: <FileCheck size={24} />, color: 'indigo', bgColor: 'bg-indigo-50', textColor: 'text-indigo-600', description: 'GSTR-1 & GSTR-3B Filings' },
  { id: 'PT', name: 'Professional Tax', icon: <FileText size={24} />, color: 'emerald', bgColor: 'bg-emerald-50', textColor: 'text-emerald-600', description: 'Monthly PT Returns' },
  { id: 'ESI_PF', name: 'ESI & PF', icon: <Users size={24} />, color: 'blue', bgColor: 'bg-blue-50', textColor: 'text-blue-600', description: 'Monthly ESI & PF Returns' },
  { id: 'TDS', name: 'Quarterly TDS', icon: <Calendar size={24} />, color: 'amber', bgColor: 'bg-amber-50', textColor: 'text-amber-600', description: 'Quarterly TDS Returns' },
  { id: 'RERA', name: 'RERA Returns', icon: <LayoutDashboard size={24} />, color: 'rose', bgColor: 'bg-rose-50', textColor: 'text-rose-600', description: 'Quarterly RERA Filings' },
];

const MONTHS = [
  'April', 'May', 'June', 'July', 'August', 'September',
  'October', 'November', 'December', 'January', 'February', 'March'
];

const FINANCIAL_YEARS = ['2023-24', '2024-25', '2025-26', '2026-27'];

export default function App() {
  const [view, setView] = useState<'home' | 'dashboard' | 'clients' | 'filings' | 'settings'>('home');
  const [activeModule, setActiveModule] = useState<string>('GST');
  const [clients, setClients] = useState<Client[]>([]);
  const [filings, setFilings] = useState<Record<string, Filing>>({}); // key: client_id
  
  const [defaultFY, setDefaultFY] = useState(() => {
    return localStorage.getItem('gst_default_fy') || '2024-25';
  });
  
  const [selectedFY, setSelectedFY] = useState(defaultFY);
  const [selectedMonth, setSelectedMonth] = useState('April');
  const [frequencySort, setFrequencySort] = useState<'None' | 'Monthly' | 'Quarterly'>('None');
  const [selectedAssignee, setSelectedAssignee] = useState('All');
  
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [formData, setFormData] = useState({
    name: '',
    gstin: '',
    username: '',
    password: '',
    filing_frequency: 'Monthly',
    assignee: ''
  });

  useEffect(() => {
    fetchClients();
  }, []);

  useEffect(() => {
    if (view === 'filings' || view === 'dashboard') {
      fetchFilings();
    }
  }, [view, selectedFY, selectedMonth, activeModule]);

  useEffect(() => {
    localStorage.setItem('gst_default_fy', defaultFY);
  }, [defaultFY]);

  const fetchClients = async () => {
    try {
      const response = await fetch('/api/clients');
      const data = await response.json();
      setClients(data);
    } catch (error) {
      console.error('Error fetching clients:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchFilings = async () => {
    try {
      const response = await fetch(`/api/filings?fy=${selectedFY}&month=${selectedMonth}&module=${activeModule}`);
      const data: Filing[] = await response.json();
      const filingMap: Record<string, Filing> = {};
      data.forEach(f => {
        filingMap[f.client_id] = f;
      });
      setFilings(filingMap);
    } catch (error) {
      console.error('Error fetching filings:', error);
    }
  };

  const handleFilingUpdate = async (clientId: number, field: string, value: string) => {
    const currentFiling = filings[clientId] || { client_id: clientId, fy: selectedFY, month: selectedMonth, module: activeModule };
    const updatedFiling = { ...currentFiling, [field]: value };
    
    setFilings(prev => ({ ...prev, [clientId]: updatedFiling }));

    try {
      await fetch('/api/filings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedFiling),
      });
    } catch (error) {
      console.error('Error updating filing:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editingClient ? `/api/clients/${editingClient.id}` : '/api/clients';
    const method = editingClient ? 'PUT' : 'POST';

    try {
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        fetchClients();
        closeModal();
      }
    } catch (error) {
      console.error('Error saving client:', error);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this client?')) return;
    try {
      const response = await fetch(`/api/clients/${id}`, { method: 'DELETE' });
      if (response.ok) fetchClients();
    } catch (error) {
      console.error('Error deleting client:', error);
    }
  };

  const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      const data = e.target?.result;
      let importedData: any[] = [];

      try {
        if (file.name.endsWith('.csv')) {
          // Use Papa for CSV as it's already configured and good at it
          Papa.parse(file, {
            header: true,
            skipEmptyLines: true,
            complete: async (results) => {
              await processImportedData(results.data);
            }
          });
          return;
        } else {
          // Use XLSX for .xlsx, .xls
          const workbook = XLSX.read(data, { type: 'binary' });
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          importedData = XLSX.utils.sheet_to_json(worksheet);
          await processImportedData(importedData);
        }
      } catch (error) {
        console.error('Import Error:', error);
        alert('Error processing file. Please ensure it is a valid CSV or Excel file.');
      }
    };

    if (file.name.endsWith('.csv')) {
      reader.readAsText(file);
    } else {
      reader.readAsBinaryString(file);
    }
  };

  const processImportedData = async (data: any[]) => {
    let successCount = 0;
    let errorCount = 0;

    for (const row of data) {
      // Basic validation - handle potential case sensitivity in headers
      const name = row.name || row.Name || row.NAME;
      const gstin = row.gstin || row.GSTIN || row.Gstin;
      
      if (!name || !gstin) {
        errorCount++;
        continue;
      }

      try {
        await fetch('/api/clients', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: name,
            gstin: gstin,
            username: row.username || row.Username || '',
            password: row.password || row.Password || '',
            filing_frequency: row.filing_frequency || row.Frequency || 'Monthly',
            assignee: row.assignee || row.Assignee || ''
          }),
        });
        successCount++;
      } catch (error) {
        console.error('Error importing client:', error);
        errorCount++;
      }
    }

    alert(`Import complete!\nSuccessfully imported: ${successCount}\nErrors: ${errorCount}`);
    fetchClients();
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const openModal = (client: Client | null = null) => {
    if (client) {
      setEditingClient(client);
      setFormData({
        name: client.name,
        gstin: client.gstin,
        username: client.username || '',
        password: client.password || '',
        filing_frequency: (client.filing_frequency as any) || 'Monthly',
        assignee: client.assignee || ''
      });
    } else {
      setEditingClient(null);
      setFormData({
        name: '',
        gstin: '',
        username: '',
        password: '',
        filing_frequency: 'Monthly',
        assignee: ''
      });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingClient(null);
  };

  const filteredClients = clients.filter(client => {
    const matchesSearch = client.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         client.gstin.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFrequency = frequencySort === 'None' || client.filing_frequency === frequencySort;
    const matchesAssignee = selectedAssignee === 'All' || (client.assignee || 'Unassigned') === selectedAssignee;
    return matchesSearch && matchesFrequency && matchesAssignee;
  });

  const assignees = Array.from(new Set(clients.map(c => c.assignee || 'Unassigned'))).sort();

  const getModuleFields = (module: string) => {
    switch (module) {
      case 'GST':
        return [
          { key: 'gstr1_date', label: 'GSTR-1 Filing Date' },
          { key: 'gstr3b_date', label: 'GSTR-3B Filing Date' }
        ];
      case 'PT':
        return [
          { key: 'pt_date', label: 'PT Filing Date' }
        ];
      case 'ESI_PF':
        return [
          { key: 'esi_date', label: 'ESI Filing Date' },
          { key: 'pf_date', label: 'PF Filing Date' }
        ];
      case 'TDS':
        return [
          { key: 'tds_date', label: 'TDS Filing Date' }
        ];
      case 'RERA':
        return [
          { key: 'rera_date', label: 'RERA Filing Date' }
        ];
      default:
        return [];
    }
  };

  const moduleFields = getModuleFields(activeModule);

  const getModuleStats = () => {
    const filingsList = Object.values(filings) as Filing[];
    const totalPossible = clients.length * moduleFields.length;
    const totalFiled = filingsList.reduce((acc, f) => {
      return acc + moduleFields.filter(field => (f as any)[field.key]).length;
    }, 0);

    const stats = moduleFields.map((field, idx) => ({
      label: field.label.replace(' Filing Date', ''),
      value: filingsList.filter(f => (f as any)[field.key]).length.toString(),
      color: idx === 0 ? 'emerald' : idx === 1 ? 'blue' : 'indigo'
    }));

    return { stats, totalFiled, totalPossible };
  };

  const { stats: moduleStats, totalFiled, totalPossible } = getModuleStats();

  const chartData = assignees.map(assignee => {
    const assigneeClients = clients.filter(c => (c.assignee || 'Unassigned') === assignee);
    const filedCount = assigneeClients.reduce((acc, client) => {
      const filing = filings[client.id] || {};
      return acc + moduleFields.filter(field => (filing as any)[field.key]).length;
    }, 0);
    const totalNeeded = assigneeClients.length * moduleFields.length;
    return {
      name: assignee,
      filed: filedCount,
      pending: totalNeeded - filedCount,
      total: totalNeeded
    };
  });

  const pieData = [
    ...moduleStats.map(s => ({ name: s.label + ' Filed', value: parseInt(s.value), color: s.color === 'emerald' ? '#10B981' : s.color === 'blue' ? '#3B82F6' : '#4F46E5' })),
    { name: 'Pending', value: Math.max(0, totalPossible - totalFiled), color: '#F59E0B' }
  ];

  return (
    <div className="min-h-screen flex bg-[#F8F9FA]">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-200 flex flex-col">
        <div className="p-6 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-200">
              <FileText size={24} />
            </div>
            <div>
              <h1 className="font-bold text-gray-900 leading-tight">GST Tracker</h1>
              <p className="text-xs text-gray-500">Professional Edition</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          <button 
            onClick={() => setView('home')}
            className={`flex items-center gap-3 w-full p-3.5 rounded-2xl transition-all group relative overflow-hidden ${
              view === 'home' 
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' 
                : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'
            }`}
          >
            <FileText size={20} className={view === 'home' ? 'text-white' : 'text-gray-400 group-hover:text-gray-600'} />
            <span className="font-bold text-sm tracking-tight">Home</span>
            {view === 'home' && (
              <motion.div layoutId="navGlow" className="absolute inset-0 bg-white/10" />
            )}
          </button>
          
          <div className="pt-4 pb-2 px-4">
            <span className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">{activeModule} Module</span>
          </div>

          <button 
            onClick={() => setView('dashboard')}
            className={`flex items-center gap-3 w-full p-3.5 rounded-2xl transition-all group relative overflow-hidden ${
              view === 'dashboard' 
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' 
                : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'
            }`}
          >
            <LayoutDashboard size={20} className={view === 'dashboard' ? 'text-white' : 'text-gray-400 group-hover:text-gray-600'} />
            <span className="font-bold text-sm tracking-tight">Dashboard</span>
            {view === 'dashboard' && (
              <motion.div layoutId="navGlow" className="absolute inset-0 bg-white/10" />
            )}
          </button>
          <button 
            onClick={() => setView('clients')}
            className={`flex items-center gap-3 w-full p-3.5 rounded-2xl transition-all group relative overflow-hidden ${
              view === 'clients' 
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' 
                : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'
            }`}
          >
            <Users size={20} className={view === 'clients' ? 'text-white' : 'text-gray-400 group-hover:text-gray-600'} />
            <span className="font-bold text-sm tracking-tight">Clients</span>
            {view === 'clients' && (
              <motion.div layoutId="navGlow" className="absolute inset-0 bg-white/10" />
            )}
          </button>
          <button 
            onClick={() => setView('filings')}
            className={`flex items-center gap-3 w-full p-3.5 rounded-2xl transition-all group relative overflow-hidden ${
              view === 'filings' 
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' 
                : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'
            }`}
          >
            <FileCheck size={20} className={view === 'filings' ? 'text-white' : 'text-gray-400 group-hover:text-gray-600'} />
            <span className="font-bold text-sm tracking-tight">Filing Status</span>
            {view === 'filings' && (
              <motion.div layoutId="navGlow" className="absolute inset-0 bg-white/10" />
            )}
          </button>
          <div className="pt-4 pb-2 px-4">
            <span className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">System</span>
          </div>
          <button 
            onClick={() => setView('settings')}
            className={`flex items-center gap-3 w-full p-3.5 rounded-2xl transition-all group relative overflow-hidden ${
              view === 'settings' 
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' 
                : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'
            }`}
          >
            <Settings size={20} className={view === 'settings' ? 'text-white' : 'text-gray-400 group-hover:text-gray-600'} />
            <span className="font-bold text-sm tracking-tight">Settings</span>
            {view === 'settings' && (
              <motion.div layoutId="navGlow" className="absolute inset-0 bg-white/10" />
            )}
          </button>
        </nav>

        <div className="p-4 border-t border-gray-100">
          <button className="flex items-center gap-3 w-full p-3 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all">
            <LogOut size={20} />
            <span className="font-medium">Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        <header className="bg-white/70 backdrop-blur-xl sticky top-0 z-30 border-b border-gray-200/50 px-8 py-5 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-black text-gray-900 tracking-tight">
              {view === 'home' ? 'Return Filing Modules' : view === 'dashboard' ? `${activeModule} Overview` : view === 'clients' ? 'Client Database' : view === 'filings' ? `${activeModule} Filing Status` : 'Settings'}
            </h2>
            <div className="flex items-center gap-2 mt-1">
              <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                {view === 'home'
                  ? 'Select a module to manage filings'
                  : view === 'dashboard' 
                  ? `${activeModule} real-time portfolio summary`
                  : view === 'clients' 
                  ? 'Manage GST credentials' 
                  : view === 'filings'
                  ? `Tracking for ${selectedMonth} ${selectedFY}`
                  : 'Configure application defaults'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {view === 'dashboard' ? (
              <div className="flex items-center gap-3">
                <select 
                  className="px-4 py-2 bg-gray-100 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
                  value={selectedFY}
                  onChange={(e) => setSelectedFY(e.target.value)}
                >
                  {FINANCIAL_YEARS.map(fy => <option key={fy} value={fy}>{fy}</option>)}
                </select>
                <select 
                  className="px-4 py-2 bg-gray-100 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                >
                  {MONTHS.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
            ) : view === 'clients' ? (
              <>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                  <input 
                    type="text" 
                    placeholder="Search clients or GSTIN..."
                    className="pl-10 pr-4 py-2 bg-gray-100 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 w-64 transition-all"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                <select 
                  className="px-4 py-2 bg-gray-100 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
                  value={frequencySort}
                  onChange={(e) => setFrequencySort(e.target.value as any)}
                >
                  <option value="None">All Frequencies</option>
                  <option value="Monthly">Monthly Only</option>
                  <option value="Quarterly">Quarterly Only</option>
                </select>
                <select 
                  className="px-4 py-2 bg-gray-100 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
                  value={selectedAssignee}
                  onChange={(e) => setSelectedAssignee(e.target.value)}
                >
                  <option value="All">All Assignees</option>
                  {assignees.map(a => <option key={a} value={a}>{a}</option>)}
                </select>
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleImport} 
                  accept=".csv, .xlsx, .xls" 
                  className="hidden" 
                />
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-2 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 px-4 py-2 rounded-xl font-medium transition-all shadow-sm active:scale-95"
                >
                  <Upload size={18} />
                  Import
                </button>
                <button 
                  onClick={() => openModal()}
                  className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl font-medium transition-all shadow-lg shadow-indigo-100 active:scale-95"
                >
                  <Plus size={18} />
                  Add Client
                </button>
              </>
            ) : view === 'filings' ? (
              <div className="flex items-center gap-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                  <input 
                    type="text" 
                    placeholder="Search clients..."
                    className="pl-10 pr-4 py-2 bg-gray-100 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 w-48 transition-all"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                <select 
                  className="px-4 py-2 bg-gray-100 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
                  value={selectedFY}
                  onChange={(e) => setSelectedFY(e.target.value)}
                >
                  {FINANCIAL_YEARS.map(fy => <option key={fy} value={fy}>{fy}</option>)}
                </select>
                <select 
                  className="px-4 py-2 bg-gray-100 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                >
                  {MONTHS.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
                <select 
                  className="px-4 py-2 bg-gray-100 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
                  value={frequencySort}
                  onChange={(e) => setFrequencySort(e.target.value as any)}
                >
                  <option value="None">All Frequencies</option>
                  <option value="Monthly">Monthly Only</option>
                  <option value="Quarterly">Quarterly Only</option>
                </select>
                <select 
                  className="px-4 py-2 bg-gray-100 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
                  value={selectedAssignee}
                  onChange={(e) => setSelectedAssignee(e.target.value)}
                >
                  <option value="All">All Assignees</option>
                  {assignees.map(a => <option key={a} value={a}>{a}</option>)}
                </select>
              </div>
            ) : null}
          </div>
        </header>

        <div className="p-8">
          <AnimatePresence mode="wait">
            {view === 'home' ? (
              <motion.div
                key="home"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
              >
                {MODULES.map((module) => (
                  <button
                    key={module.id}
                    onClick={() => {
                      setActiveModule(module.id);
                      setView('dashboard');
                    }}
                    className="group bg-white p-8 rounded-[2.5rem] border border-gray-200 shadow-sm hover:shadow-xl hover:shadow-indigo-100 transition-all text-left relative overflow-hidden"
                  >
                    <div className={`absolute top-0 right-0 w-32 h-32 ${module.bgColor} rounded-full -mr-16 -mt-16 group-hover:scale-110 transition-transform duration-500`} />
                    <div className="relative z-10">
                      <div className={`w-14 h-14 ${module.bgColor} ${module.textColor} rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform`}>
                        {module.icon}
                      </div>
                      <h3 className="text-xl font-black text-gray-900 mb-2">{module.name}</h3>
                      <p className="text-sm text-gray-500 mb-6">{module.description}</p>
                      <div className="flex items-center gap-2 text-indigo-600 font-bold text-sm">
                        Open Dashboard <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
                      </div>
                    </div>
                  </button>
                ))}
              </motion.div>
            ) : view === 'dashboard' ? (
              <motion.div 
                key="dashboard"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-8"
              >
                {/* Stats Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <StatCard 
                    label="Total Clients" 
                    value={clients.length.toString()} 
                    icon={<Users />} 
                    trend="Active Database"
                    color="indigo"
                  />
                  {moduleStats.map((stat, idx) => (
                    <StatCard 
                      key={`stat-${idx}`}
                      label={`${stat.label} Filed`}
                      value={stat.value} 
                      icon={<FileCheck />} 
                      trend="On track"
                      color={stat.color as any}
                    />
                  ))}
                  <StatCard 
                    label="Pending Filings" 
                    value={(totalPossible - totalFiled).toString()} 
                    icon={<AlertCircle />} 
                    trend="Needs attention"
                    color="amber"
                  />
                </div>

                {/* Charts Section */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-2 bg-white p-6 rounded-3xl border border-gray-200 shadow-sm">
                    <div className="flex items-center justify-between mb-8">
                      <div>
                        <h3 className="text-lg font-bold text-gray-900">Assignee Performance</h3>
                        <p className="text-sm text-gray-500">Filing completion status by team member</p>
                      </div>
                      <BarChart3 className="text-gray-400" size={20} />
                    </div>
                    <div className="h-[300px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
                          <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#6B7280', fontSize: 12 }} dy={10} />
                          <YAxis axisLine={false} tickLine={false} tick={{ fill: '#6B7280', fontSize: 12 }} />
                          <Tooltip 
                            cursor={{ fill: '#F9FAFB' }}
                            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                          />
                          <Bar dataKey="filed" fill="#4F46E5" radius={[4, 4, 0, 0]} barSize={40} name="Filed" />
                          <Bar dataKey="pending" fill="#E5E7EB" radius={[4, 4, 0, 0]} barSize={40} name="Pending" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm">
                    <div className="flex items-center justify-between mb-8">
                      <div>
                        <h3 className="text-lg font-bold text-gray-900">Overall Status</h3>
                        <p className="text-sm text-gray-500">Portfolio health distribution</p>
                      </div>
                      <PieChartIcon className="text-gray-400" size={20} />
                    </div>
                    <div className="h-[250px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={pieData}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={5}
                            dataKey="value"
                          >
                            {pieData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip 
                            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                          />
                          <Legend verticalAlign="bottom" height={36} iconType="circle" />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-6 pt-6 border-t border-gray-100">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-500">Total Progress</span>
                        <span className="font-bold text-indigo-600">
                          {Math.round((totalFiled / (totalPossible || 1)) * 100)}%
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full bg-gray-100 rounded-full overflow-hidden">
                        <motion.div 
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.round((totalFiled / (totalPossible || 1)) * 100)}%` }}
                          className="h-full bg-indigo-600"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Recent Activity / Quick Actions */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm">
                    <h3 className="text-lg font-bold text-gray-900 mb-6">Assignee Breakdown</h3>
                    <div className="space-y-4">
                      {assignees.map(assignee => {
                        const assigneeClients = clients.filter(c => (c.assignee || 'Unassigned') === assignee);
                        const filedCount = assigneeClients.reduce((acc, client) => {
                          const filing = filings[client.id] || {};
                          return acc + moduleFields.filter(field => (filing as any)[field.key]).length;
                        }, 0);
                        const totalNeeded = assigneeClients.length * moduleFields.length;
                        const percentage = totalNeeded > 0 ? Math.round((filedCount / totalNeeded) * 100) : 0;

                        return (
                          <div key={assignee} className="group p-3 hover:bg-gray-50 rounded-2xl transition-all">
                            <div className="flex items-center justify-between text-sm mb-2">
                              <div className="flex items-center gap-2">
                                <div className="w-8 h-8 bg-indigo-50 text-indigo-600 rounded-full flex items-center justify-center text-xs font-bold">
                                  {(assignee as string).charAt(0)}
                                </div>
                                <span className="font-semibold text-gray-700">{assignee}</span>
                              </div>
                              <span className="text-gray-500 font-medium">{filedCount} / {totalNeeded} Filed</span>
                            </div>
                            <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                              <motion.div 
                                initial={{ width: 0 }}
                                animate={{ width: `${percentage}%` }}
                                className="h-full bg-indigo-600" 
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="bg-gradient-to-br from-indigo-600 to-violet-700 p-8 rounded-3xl text-white shadow-xl shadow-indigo-200 flex flex-col justify-between relative overflow-hidden group">
                    <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 bg-white/10 rounded-full blur-3xl group-hover:bg-white/20 transition-all duration-700" />
                    <div className="relative z-10">
                      <div className="w-12 h-12 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center mb-6">
                        <TrendingUp size={24} />
                      </div>
                      <h3 className="text-2xl font-bold mb-2">Ready to file?</h3>
                      <p className="text-indigo-100 text-sm max-w-xs">
                        You've completed {Math.round((totalFiled / (totalPossible || 1)) * 100)}% of your {activeModule} portfolio for {selectedMonth}.
                      </p>
                    </div>
                    <button 
                      onClick={() => setView('filings')}
                      className="relative z-10 mt-8 flex items-center justify-center gap-2 w-full py-3 bg-white text-indigo-600 rounded-2xl font-bold hover:bg-indigo-50 transition-all active:scale-95 group"
                    >
                      Update Filing Status
                      <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
                    </button>
                  </div>
                </div>
              </motion.div>
            ) : view === 'clients' ? (
              <motion.div 
                key="clients"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden"
              >
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50/50">
                      <th className="px-6 py-4 data-table-header">Client Details</th>
                      <th className="px-6 py-4 data-table-header">Assignee</th>
                      <th className="px-6 py-4 data-table-header">Frequency</th>
                      <th className="px-6 py-4 data-table-header">Credentials</th>
                      <th className="px-6 py-4 data-table-header text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {isLoading ? (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                          <div className="flex flex-col items-center gap-3">
                            <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                            <p>Loading clients...</p>
                          </div>
                        </td>
                      </tr>
                    ) : filteredClients.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                          <div className="flex flex-col items-center gap-3 opacity-50">
                            <AlertCircle size={48} />
                            <p>No clients found. Add your first client to get started.</p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredClients.map((client) => (
                        <tr key={client.id} className="data-table-row group">
                          <td className="px-6 py-4">
                            <div className="flex flex-col">
                              <span className="font-semibold text-gray-900">{client.name}</span>
                              <span className="text-xs font-mono text-gray-500 mt-0.5">{client.gstin}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2 text-sm text-gray-600">
                              <User size={14} className="text-gray-400" />
                              <span>{client.assignee || 'Unassigned'}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span className={`px-2 py-1 rounded-lg text-xs font-medium ${
                              client.filing_frequency === 'Quarterly' 
                                ? 'bg-purple-50 text-purple-600' 
                                : 'bg-blue-50 text-blue-600'
                            }`}>
                              {client.filing_frequency || 'Monthly'}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center gap-2 text-xs text-gray-600">
                                <User size={12} className="text-gray-400" />
                                <span>{client.username || '—'}</span>
                              </div>
                              <div className="flex items-center gap-2 text-xs text-gray-600">
                                <Key size={12} className="text-gray-400" />
                                <span className="font-mono">••••••••</span>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button 
                                onClick={() => openModal(client)}
                                className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                              >
                                <Edit2 size={16} />
                              </button>
                              <button 
                                onClick={() => handleDelete(client.id)}
                                className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </motion.div>
            ) : view === 'filings' ? (
              <motion.div 
                key="filings"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="space-y-6"
              >
                <div className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden">
                  <div className="px-6 py-6 border-b border-gray-100 bg-gray-50/30 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center">
                        <Calendar size={24} />
                      </div>
                      <div>
                        <h3 className="font-bold text-gray-900 text-lg">
                          Filing Status: {selectedMonth} {selectedFY}
                        </h3>
                        <p className="text-sm text-gray-500">Update and track real-time progress</p>
                      </div>
                    </div>
                    <div className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-600 shadow-sm">
                      {filteredClients.length} CLIENTS TOTAL
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-gray-50/10">
                          <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Client</th>
                          <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Assignee</th>
                          <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Frequency</th>
                          {moduleFields.map(field => (
                            <th key={field.key} className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">{field.label}</th>
                          ))}
                          <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Remarks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {filteredClients.map((client) => {
                          const filing = filings[client.id] || {};
                          return (
                            <tr key={client.id} className="hover:bg-gray-50/50 transition-colors group">
                              <td className="px-6 py-5">
                                <div className="flex flex-col">
                                  <span className="font-bold text-gray-900 group-hover:text-indigo-600 transition-colors">{client.name}</span>
                                  <span className="text-xs font-mono text-gray-400 mt-0.5">{client.gstin}</span>
                                </div>
                              </td>
                              <td className="px-6 py-5">
                                <div className="flex items-center gap-2">
                                  <div className="w-6 h-6 bg-gray-100 rounded-full flex items-center justify-center text-[10px] font-bold text-gray-500">
                                    {(client.assignee || 'U').charAt(0)}
                                  </div>
                                  <span className="text-sm font-medium text-gray-600">{client.assignee || 'Unassigned'}</span>
                                </div>
                              </td>
                              <td className="px-6 py-5">
                                <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider ${
                                  client.filing_frequency === 'Quarterly' 
                                    ? 'bg-purple-50 text-purple-600 border border-purple-100' 
                                    : 'bg-blue-50 text-blue-600 border border-blue-100'
                                }`}>
                                  {client.filing_frequency || 'Monthly'}
                                </span>
                              </td>
                              {moduleFields.map(field => (
                                <td key={field.key} className="px-6 py-5">
                                  <input 
                                    type="date" 
                                    className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all outline-none"
                                    value={(filing as any)[field.key] || ''}
                                    onChange={(e) => handleFilingUpdate(client.id, field.key, e.target.value)}
                                  />
                                </td>
                              ))}
                              <td className="px-6 py-5">
                                <div className="relative">
                                  <MessageSquare className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300" size={14} />
                                  <input 
                                    type="text" 
                                    placeholder="Add notes..."
                                    className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all outline-none"
                                    value={filing.remarks || ''}
                                    onChange={(e) => handleFilingUpdate(client.id, 'remarks', e.target.value)}
                                  />
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div 
                key="settings"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="max-w-2xl mx-auto space-y-8"
              >
                <div className="bg-white p-8 rounded-3xl border border-gray-200 shadow-sm">
                  <div className="flex items-center gap-4 mb-8">
                    <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center">
                      <Settings size={24} />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-gray-900">General Settings</h3>
                      <p className="text-sm text-gray-500">Manage your workspace preferences</p>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl">
                      <div>
                        <h4 className="font-bold text-gray-900">Default Financial Year</h4>
                        <p className="text-xs text-gray-500">Set the default year for dashboard and filings</p>
                      </div>
                      <select 
                        className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm font-bold text-gray-700 focus:ring-2 focus:ring-indigo-500 transition-all"
                        value={defaultFY}
                        onChange={(e) => setDefaultFY(e.target.value)}
                      >
                        {FINANCIAL_YEARS.map(fy => <option key={fy} value={fy}>{fy}</option>)}
                      </select>
                    </div>

                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl opacity-50 cursor-not-allowed">
                      <div>
                        <h4 className="font-bold text-gray-900">Dark Mode</h4>
                        <p className="text-xs text-gray-500">Switch between light and dark themes</p>
                      </div>
                      <div className="w-12 h-6 bg-gray-200 rounded-full relative">
                        <div className="absolute left-1 top-1 w-4 h-4 bg-white rounded-full" />
                      </div>
                    </div>

                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl opacity-50 cursor-not-allowed">
                      <div>
                        <h4 className="font-bold text-gray-900">Email Notifications</h4>
                        <p className="text-xs text-gray-500">Receive weekly filing summaries</p>
                      </div>
                      <div className="w-12 h-6 bg-gray-200 rounded-full relative">
                        <div className="absolute left-1 top-1 w-4 h-4 bg-white rounded-full" />
                      </div>
                    </div>
                  </div>

                  <div className="mt-8 pt-8 border-t border-gray-100 flex justify-end">
                    <button 
                      onClick={() => setView('dashboard')}
                      className="px-8 py-3 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 active:scale-95"
                    >
                      Save & Close
                    </button>
                  </div>
                </div>

                <div className="bg-amber-50 border border-amber-100 p-6 rounded-3xl flex gap-4">
                  <AlertCircle className="text-amber-600 shrink-0" size={24} />
                  <div>
                    <h4 className="font-bold text-amber-900 text-sm">Pro Tip</h4>
                    <p className="text-amber-700 text-xs mt-1 leading-relaxed">
                      Setting a default financial year will automatically apply it whenever you refresh the application. You can still switch years temporarily using the dropdown in the header.
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeModal}
              className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden"
            >
              <div className="px-8 py-6 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                <div>
                  <h3 className="text-xl font-bold text-gray-900">
                    {editingClient ? 'Edit Client Details' : 'Add New Client'}
                  </h3>
                  <p className="text-sm text-gray-500">Enter the client information for credential tracking</p>
                </div>
                <button onClick={closeModal} className="p-2 hover:bg-gray-200 rounded-full transition-colors">
                  <X size={20} className="text-gray-500" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-8 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-gray-700">Client Name</label>
                    <input 
                      required
                      type="text" 
                      className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                      placeholder="Enter full name"
                      value={formData.name}
                      onChange={(e) => setFormData({...formData, name: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-gray-700">GSTIN</label>
                    <input 
                      required
                      type="text" 
                      className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all uppercase font-mono"
                      placeholder="29AAAAA0000A1Z5"
                      value={formData.gstin}
                      onChange={(e) => setFormData({...formData, gstin: e.target.value.toUpperCase()})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-gray-700">Portal Username</label>
                    <input 
                      type="text" 
                      className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                      placeholder="Username"
                      value={formData.username}
                      onChange={(e) => setFormData({...formData, username: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-gray-700">Portal Password</label>
                    <input 
                      type="password" 
                      className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                      placeholder="••••••••"
                      value={formData.password}
                      onChange={(e) => setFormData({...formData, password: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-gray-700">Assignee</label>
                    <input 
                      type="text" 
                      className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                      placeholder="Enter assignee name"
                      value={formData.assignee}
                      onChange={(e) => setFormData({...formData, assignee: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-gray-700">Filing Frequency</label>
                    <select 
                      className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                      value={formData.filing_frequency}
                      onChange={(e) => setFormData({...formData, filing_frequency: e.target.value as any})}
                    >
                      <option value="Monthly">Monthly</option>
                      <option value="Quarterly">Quarterly</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4">
                  <button 
                    type="button"
                    onClick={closeModal}
                    className="px-6 py-2.5 text-gray-600 font-medium hover:bg-gray-100 rounded-xl transition-all"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-2.5 rounded-xl font-bold transition-all shadow-lg shadow-indigo-100 active:scale-95"
                  >
                    <Save size={18} />
                    {editingClient ? 'Update Client' : 'Save Client'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function NavItem({ icon, label, active = false }: { icon: React.ReactNode, label: string, active?: boolean }) {
  return (
    <a 
      href="#" 
      className={`flex items-center gap-3 p-3 rounded-xl transition-all group ${
        active 
          ? 'bg-indigo-50 text-indigo-600' 
          : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'
      }`}
    >
      <span className={`${active ? 'text-indigo-600' : 'text-gray-400 group-hover:text-gray-600'}`}>
        {icon}
      </span>
      <span className="font-medium">{label}</span>
      {active && <motion.div layoutId="activeNav" className="ml-auto w-1.5 h-1.5 bg-indigo-600 rounded-full" />}
    </a>
  );
}

interface StatCardProps {
  key?: string | number;
  label: string;
  value: string;
  icon: React.ReactNode;
  trend: string;
  color?: 'indigo' | 'emerald' | 'blue' | 'amber' | 'rose';
}

function StatCard({ label, value, icon, trend, color = 'indigo' }: StatCardProps) {
  const colors = {
    indigo: 'bg-indigo-50 text-indigo-600 shadow-indigo-100',
    emerald: 'bg-emerald-50 text-emerald-600 shadow-emerald-100',
    blue: 'bg-blue-50 text-blue-600 shadow-blue-100',
    amber: 'bg-amber-50 text-amber-600 shadow-amber-100',
    rose: 'bg-rose-50 text-rose-600 shadow-rose-100'
  };

  const iconColors = {
    indigo: 'text-indigo-600',
    emerald: 'text-emerald-600',
    blue: 'text-blue-600',
    amber: 'text-amber-600',
    rose: 'text-rose-600'
  };

  return (
    <motion.div 
      whileHover={{ y: -5 }}
      className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm transition-all hover:shadow-xl hover:shadow-gray-200/50"
    >
      <div className="flex items-center justify-between mb-4">
        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-inner ${colors[color]}`}>
          {React.cloneElement(icon as React.ReactElement, { className: iconColors[color], size: 24 })}
        </div>
        <span className="text-[10px] font-bold text-gray-400 bg-gray-50 px-2 py-1 rounded-lg uppercase tracking-wider">
          {trend}
        </span>
      </div>
      <h4 className="text-sm font-bold text-gray-500">{label}</h4>
      <p className="text-3xl font-black text-gray-900 mt-1">{value}</p>
    </motion.div>
  );
}
