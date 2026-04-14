import React, { useState, useEffect, useMemo, useRef } from "react";
import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getAuth,
  signInAnonymously,
  signInWithCustomToken,
  onAuthStateChanged,
} from "firebase/auth";
import {
  getFirestore,
  collection,
  onSnapshot,
  doc,
  setDoc,
  updateDoc,
  writeBatch,
  deleteDoc,
  getDocs,
} from "firebase/firestore";
import {
  Search,
  LayoutDashboard,
  ListTodo,
  Archive,
  Mail,
  AlertCircle,
  RefreshCw,
  X,
  FileText,
  Send,
  LogOut,
  User,
  ShieldAlert,
  Trash2,
  Menu,
  ChevronRight,
  ChevronDown,
  Upload,
  PieChart,
  CheckCircle2,
  ArrowLeft
} from "lucide-react";

// --- Firebase Initialization ---
const firebaseConfig =
  typeof __firebase_config !== "undefined"
    ? JSON.parse(__firebase_config)
    : {
        apiKey: "AIzaSyD_Yx1KPgmdkjgC7DFbe7Vc-QSh31ute4w",
        authDomain: "zephyr-express-live.firebaseapp.com",
        projectId: "zephyr-express-live",
        storageBucket: "zephyr-express-live.firebasestorage.app",
        messagingSenderId: "1053263490930",
        appId: "1:1053263490930:web:39e2f4a19cfe04ec0177eb",
      };

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== "undefined" ? __app_id : "zephyr-portal-app";

// --- Helper Functions ---
const parseDateString = (dateInput) => {
  if (!dateInput && dateInput !== 0) return null;
  
  if (typeof dateInput === 'number' || (typeof dateInput === 'string' && !isNaN(dateInput) && String(dateInput).trim() !== '')) {
    const num = Number(dateInput);
    if (num > 20000 && num < 99999) {
      const utcDays = num - 25569;
      const d = new Date(utcDays * 86400 * 1000);
      return new Date(d.getTime() + d.getTimezoneOffset() * 60000);
    }
  }

  const dateStr = String(dateInput).trim();
  
  // Handle MM/DD/YYYY or M/D/YYYY
  const mdYMatch = dateStr.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (mdYMatch) {
    return new Date(mdYMatch[3], parseInt(mdYMatch[1]) - 1, mdYMatch[2]);
  }
  
  const d = new Date(dateStr);
  if (!isNaN(d)) return d;
  
  return null;
};

const formatDateToMMDDYYYY = (dateInput) => {
  if (!dateInput && dateInput !== 0) return "";
  const d = parseDateString(dateInput);
  if (!d || isNaN(d)) return String(dateInput); // return original if invalid
  return `${(d.getMonth() + 1).toString().padStart(2, "0")}/${d.getDate().toString().padStart(2, "0")}/${d.getFullYear()}`;
};

const calculateAging = (shipDateStr) => {
  const shipDate = parseDateString(shipDateStr);
  if (!shipDate) return 0;
  
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  shipDate.setHours(0, 0, 0, 0);
  
  const diffTime = today - shipDate;
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays); // Prevent negative aging
};

const generateTimestamp = () => {
  const date = new Date();
  return `${date.getDate().toString().padStart(2, "0")}-${date.toLocaleString("default", { month: "short" })}-${date.getFullYear().toString().slice(-2)} ${date.getHours().toString().padStart(2, "0")}:${date.getMinutes().toString().padStart(2, "0")}`;
};

const formatHistory = (oldHistory, newEntry, userEmail = "User") => {
  const logLine = `[${generateTimestamp()} | ${userEmail}] ${newEntry}`;
  return oldHistory ? `${logLine}\n${oldHistory}` : logLine;
};

// --- Reusable UI Components ---
const Modal = ({ isOpen, onClose, title, children, size = "md" }) => {
  if (!isOpen) return null;
  const maxWidth = size === "lg" ? "max-w-4xl" : size === "xl" ? "max-w-6xl" : "max-w-2xl";
  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex justify-center items-center p-4">
      <div className={`bg-white rounded-xl shadow-2xl w-full flex flex-col max-h-[90vh] animate-in fade-in zoom-in duration-200 ${maxWidth}`}>
        <div className="flex justify-between items-center p-5 border-b border-slate-100 shrink-0">
          <h2 className="text-xl font-bold text-slate-800">{title}</h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-rose-500 transition-colors bg-slate-50 hover:bg-rose-50 rounded-full p-1"
          >
            <X size={20} />
          </button>
        </div>
        <div className="p-6 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
};

const ProCard = ({ title, value, bgColor, textColor = "text-white", valueColor }) => (
  <div className="rounded-xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow duration-200 overflow-hidden flex flex-col h-full bg-white">
    <div
      className={`p-3 text-center text-xs font-bold uppercase tracking-wider ${textColor}`}
      style={{ backgroundColor: bgColor }}
    >
      {title}
    </div>
    <div
      className={`p-6 flex-grow flex items-center justify-center text-4xl font-black`}
      style={{ color: valueColor || (bgColor === "#FFFFFF" ? "#1E293B" : bgColor) }}
    >
      {value}
    </div>
  </div>
);

const PieChartSvg = ({ data }) => {
  // SVG Pie chart calculation
  const total = Object.values(data).reduce((acc, val) => acc + val, 0);
  if (total === 0) return null;
  
  let cumulativePercent = 0;
  
  const getCoordinatesForPercent = (percent) => {
    const x = Math.cos(2 * Math.PI * percent);
    const y = Math.sin(2 * Math.PI * percent);
    return [x, y];
  };

  const colors = ["#4F46E5", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#64748B", "#06B6D4", "#EC4899"];

  return (
    <svg viewBox="-1 -1 2 2" className="w-full h-full transform -rotate-90">
      {Object.entries(data).map(([key, value], index) => {
        const percent = value / total;
        if (percent === 0) return null;
        if (percent === 1) {
            return <circle key={key} cx="0" cy="0" r="1" fill={colors[index % colors.length]} />;
        }
        
        const [startX, startY] = getCoordinatesForPercent(cumulativePercent);
        cumulativePercent += percent;
        const [endX, endY] = getCoordinatesForPercent(cumulativePercent);
        
        const largeArcFlag = percent > 0.5 ? 1 : 0;
        
        const pathData = [
          `M ${startX} ${startY}`,
          `A 1 1 0 ${largeArcFlag} 1 ${endX} ${endY}`,
          `L 0 0`,
        ].join(' ');
        
        return <path key={key} d={pathData} fill={colors[index % colors.length]} />;
      })}
    </svg>
  );
};

const DataRow = React.memo(({ item, isArchive, handleUpdateRemark, handleMarkDelivered, handleRevertToPending }) => {
  const [expanded, setExpanded] = useState(false);
  const [cRemark, setCRemark] = useState(item.clientRemarks || "");
  const [zRemark, setZRemark] = useState(item.zephyrRemarks || "");
  
  const isCritical = item.aging > 7 && !isArchive;
  const isReverted = (item.history || "").includes("REVERTED");
  
  return (
    <div className={`border-b border-slate-100 transition-colors ${expanded ? 'bg-indigo-50/30' : 'hover:bg-slate-50 bg-white'}`}>
      <div 
        className="grid grid-cols-12 gap-4 px-6 py-4 items-center cursor-pointer"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="col-span-2 font-black text-slate-800 flex items-center gap-2">
          {item.awb}
        </div>
        <div className="col-span-2 text-sm font-semibold text-slate-700 truncate" title={item.dest}>
          {item.dest || "-"}
        </div>
        <div className="col-span-2 text-sm font-bold text-slate-600">
          {item.network || "-"}
        </div>
        <div className="col-span-2 text-sm text-slate-600">
          {item.shipDate || "-"}
        </div>
        <div className="col-span-2">
           <span className={`px-2 py-1 rounded text-xs font-bold ${isCritical ? "bg-rose-100 text-rose-700" : "bg-indigo-50 text-indigo-700"}`}>
             {item.aging} Days
           </span>
        </div>
        <div className="col-span-1 text-sm font-bold text-indigo-600 truncate" title={item.eventName}>
           {item.eventName || "Pending"}
        </div>
        <div className="col-span-1 flex justify-end text-slate-400">
           {expanded ? <ChevronDown size={20} /> : <ChevronRight size={20} />}
        </div>
      </div>
      
      {expanded && (
        <div className="px-6 pb-6 pt-2 bg-slate-50/50 border-t border-slate-100 animate-in slide-in-from-top-2">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-2 space-y-4">
              <div className="grid grid-cols-2 gap-4 bg-white p-4 rounded-xl border border-slate-200">
                 <div>
                   <div className="text-[10px] uppercase font-bold text-slate-400">Shipper</div>
                   <div className="font-semibold text-sm">{item.shpName || "-"}</div>
                 </div>
                 <div>
                   <div className="text-[10px] uppercase font-bold text-slate-400">Pcs / Wt</div>
                   <div className="font-semibold text-sm">{item.pcs || "0"} / {item.weight || "0"}kg</div>
                 </div>
              </div>
              
              {!isArchive && (
                <div className="space-y-3">
                  <div className="flex gap-2">
                    <input 
                      className="flex-1 bg-white border border-slate-200 rounded-lg px-4 py-2 text-sm focus:ring-2 focus:ring-indigo-500" 
                      placeholder="Client Remark..." 
                      value={cRemark} 
                      onChange={(e) => setCRemark(e.target.value)} 
                    />
                    <button onClick={() => handleUpdateRemark(item.awb, 'clientRemarks', cRemark, item)} className="px-4 py-2 bg-slate-800 text-white rounded-lg text-sm font-bold">Update</button>
                  </div>
                  <div className="flex gap-2">
                    <input 
                      className="flex-1 bg-white border border-slate-200 rounded-lg px-4 py-2 text-sm focus:ring-2 focus:ring-indigo-500" 
                      placeholder="Zephyr Remark..." 
                      value={zRemark} 
                      onChange={(e) => setZRemark(e.target.value)} 
                    />
                    <button onClick={() => handleUpdateRemark(item.awb, 'zephyrRemarks', zRemark, item)} className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold">Update</button>
                  </div>
                </div>
              )}
              {isArchive && (
                <button onClick={() => handleRevertToPending(item)} className="px-4 py-2 bg-amber-100 text-amber-800 rounded-lg text-sm font-bold flex items-center gap-2">
                  <RefreshCw size={16}/> Revert to Pending
                </button>
              )}
            </div>
            
            <div className="flex flex-col">
              <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">Remarks History</div>
              <div className="flex-1 bg-white border border-slate-200 p-3 overflow-y-auto font-mono text-[10px] whitespace-pre-wrap rounded-lg text-slate-600 min-h-[120px] max-h-[160px]">
                {item.history || "No history"}
              </div>
              {!isArchive && (
                <button onClick={() => handleMarkDelivered(item)} className="mt-3 w-full py-3 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg font-bold flex items-center justify-center gap-2 transition-colors shadow-sm">
                  <CheckCircle2 size={18} /> Mark Delivered
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

// --- Main Application ---
export default function App() {
  const [appUser, setAppUser] = useState(null);
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [shipments, setShipments] = useState([]);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [loading, setLoading] = useState(true);
  
  const [usersList, setUsersList] = useState([]);

  // Modals & Sidebar
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(true);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Auth & Sync
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== "undefined" && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error("Auth Error", err);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, setFirebaseUser);
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!firebaseUser) return;

    const shipmentsRef = collection(db, "artifacts", appId, "public", "data", "shipments");
    const unsubscribe = onSnapshot(shipmentsRef, (snapshot) => {
      const data = [];
      snapshot.forEach((doc) => data.push({ id: doc.id, ...doc.data() }));

      const updatedData = data.map((item) => ({
        ...item,
        aging: item.status === "Pending" ? calculateAging(item.shipDate) : item.aging,
        shipDate: formatDateToMMDDYYYY(item.shipDate),
        eventDate: formatDateToMMDDYYYY(item.eventDate || item.shipDate)
      }));

      setShipments(updatedData);
      setLoading(false);
    });

    const usersRef = collection(db, "artifacts", appId, "users");
    const unsubscribeUsers = onSnapshot(usersRef, (snapshot) => {
      const uData = [];
      snapshot.forEach((doc) => uData.push({ id: doc.id, ...doc.data() }));

      if (uData.length === 0) {
        const batch = writeBatch(db);
        batch.set(doc(usersRef, "dev"), { username: "Dev", password: "0000", role: "Superior" });
        batch.set(doc(usersRef, "asd"), { username: "ASD", password: "1234", role: "Owner" });
        batch.commit();
      } else {
        setUsersList(uData);
      }
    });

    return () => { unsubscribe(); unsubscribeUsers(); };
  }, [firebaseUser]);

  // --- Dashboard Metrics ---
  const metrics = useMemo(() => {
    const today = new Date();
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    let currentMonth = 0; let pendencies = 0; let delivered = 0;
    let critPend = 0; let lessPend = 0; let revertCount = 0; let rtoCount = 0;
    const networks = {}; const networkPie = {};

    shipments.forEach((s) => {
      const isArchived = s.status === "Delivered";
      const historyStr = (s.history || "").toUpperCase();
      const eventName = (s.eventName || "").toUpperCase();
      const net = s.network || "UNKNOWN";

      if (!networks[net]) networks[net] = { total: 0, pending: 0, delivered: 0 };
      networks[net].total++;
      networkPie[net] = (networkPie[net] || 0) + 1;

      const sDate = parseDateString(s.shipDate);
      if (sDate && sDate >= startOfMonth && sDate.getMonth() === today.getMonth()) {
        currentMonth++;
      }

      if (historyStr.includes("REVERTED TO PENDING")) revertCount++;
      if (eventName.includes("RTO") || eventName.includes("RETURN") || historyStr.includes("RTO")) rtoCount++;

      if (isArchived) {
        delivered++;
        networks[net].delivered++;
      } else {
        pendencies++;
        networks[net].pending++;
        if (s.aging > 7) critPend++;
        else lessPend++;
      }
    });

    const lifetime = pendencies + delivered;
    const successRate = lifetime > 0 ? Math.round((delivered / lifetime) * 100) + "%" : "0%";

    return { lifetime, currentMonth, pendencies, delivered, successRate, critPend, lessPend, revertCount, rtoCount, networks, networkPie };
  }, [shipments]);

  // --- Actions ---
  const handleUpdateRemark = React.useCallback(async (awb, field, value, currentItem) => {
    if (!firebaseUser || !appUser || !value.trim() || currentItem[field] === value) return;
    const docRef = doc(db, "artifacts", appId, "public", "data", "shipments", awb);
    const prefix = field === "clientRemarks" ? "[Client | " : "[Zephyr | ";
    const logEntry = `${prefix}${generateTimestamp()} | ${appUser.username}] ${value}`;
    const newHistory = formatHistory(currentItem.history, logEntry, appUser.username);

    await updateDoc(docRef, { [field]: value, history: newHistory });
  }, [firebaseUser, appUser]);

  const handleMarkDelivered = React.useCallback(async (item) => {
    if (!firebaseUser || !appUser) return;
    const docRef = doc(db, "artifacts", appId, "public", "data", "shipments", item.awb);
    const newHistory = formatHistory(item.history, "MARKED AS DELIVERED", appUser.username);

    await updateDoc(docRef, {
      status: "Delivered",
      history: newHistory,
      eventName: "Delivered",
      eventDate: formatDateToMMDDYYYY(new Date())
    });
  }, [firebaseUser, appUser]);

  const handleRevertToPending = React.useCallback(async (item) => {
    if (!firebaseUser || !appUser) return;
    const docRef = doc(db, "artifacts", appId, "public", "data", "shipments", item.awb);
    const newHistory = formatHistory(item.history, "REVERTED TO PENDING", appUser.username);

    await updateDoc(docRef, { status: "Pending", history: newHistory, eventName: "Reverted" });
  }, [firebaseUser, appUser]);

  // --- Views ---
  const DashboardView = () => (
    <div className="p-8 space-y-8 max-w-7xl mx-auto animate-in fade-in duration-300">
      <div>
        <h2 className="text-3xl font-black text-slate-800 tracking-tight">Overview</h2>
        <p className="text-slate-500 mt-1">Real-time metrics and shipment performance</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-5 gap-5">
        <ProCard title="Lifetime Volume" value={metrics.lifetime} bgColor="#475569" />
        <ProCard title="Current Month" value={metrics.currentMonth} bgColor="#4F46E5" />
        <ProCard title="Active Pending" value={metrics.pendencies} bgColor="#F59E0B" />
        <ProCard title="Total Delivered" value={metrics.delivered} bgColor="#10B981" />
        <ProCard title="Success Rate" value={metrics.successRate} bgColor="#8B5CF6" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
        <ProCard title="Healthy Pending (≤7 Days)" value={metrics.lessPend} bgColor="#FFFFFF" textColor="text-slate-500" valueColor="#10B981" />
        <ProCard title="Critical Pending (>7 Days)" value={metrics.critPend} bgColor="#EF4444" />
        <ProCard title="Reverted Status" value={metrics.revertCount} bgColor="#FFFFFF" textColor="text-slate-500" valueColor="#F59E0B" />
        <ProCard title="RTO / Returned" value={metrics.rtoCount} bgColor="#64748B" />
      </div>
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden mt-8">
        <div className="bg-slate-50 border-b border-slate-100 px-6 py-4">
          <h3 className="font-bold text-slate-800 text-lg">Network Distribution</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-white text-slate-400 text-xs uppercase tracking-wider">
                <th className="px-6 py-4 border-b font-semibold">Network</th>
                <th className="px-6 py-4 border-b text-center font-semibold">Volume</th>
                <th className="px-6 py-4 border-b text-center font-semibold">Delivered</th>
                <th className="px-6 py-4 border-b text-center font-semibold">Pending</th>
                <th className="px-6 py-4 border-b w-1/3 font-semibold">Performance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {Object.entries(metrics.networks).map(([net, data]) => {
                const rate = data.total > 0 ? Math.round((data.delivered / data.total) * 100) : 0;
                return (
                  <tr key={net} className="hover:bg-slate-50">
                    <td className="px-6 py-4 font-bold text-slate-800">{net}</td>
                    <td className="px-6 py-4 text-center font-medium text-slate-600">{data.total}</td>
                    <td className="px-6 py-4 text-center text-emerald-600 font-bold">{data.delivered}</td>
                    <td className="px-6 py-4 text-center text-amber-600 font-bold">{data.pending}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                          <div className={`h-full rounded-full ${rate > 80 ? "bg-emerald-500" : rate > 50 ? "bg-indigo-500" : "bg-amber-500"}`} style={{ width: `${rate}%` }}></div>
                        </div>
                        <span className="text-sm font-bold text-slate-600 min-w-[3ch]">{rate}%</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const DataTable = ({ isArchive }) => {
    const [searchQuery, setSearchQuery] = useState("");

    const data = useMemo(() => {
      let filtered = shipments.filter((s) => s.status === (isArchive ? "Delivered" : "Pending") && s.status !== "Deleted");
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        filtered = filtered.filter(s => s.awb.toLowerCase().includes(q));
      }
      return filtered.sort((a, b) => b.aging - a.aging);
    }, [shipments, isArchive, searchQuery]);

    return (
      <div className="p-8 flex flex-col h-full max-w-7xl mx-auto animate-in fade-in duration-300">
        <div className="flex flex-col md:flex-row justify-between items-end mb-6 gap-4">
          <div>
            <h2 className="text-3xl font-black text-slate-800 flex items-center gap-3">
              <div className={`p-2 rounded-lg text-white ${isArchive ? "bg-emerald-500" : "bg-indigo-500"}`}>
                {isArchive ? <Archive size={24} /> : <ListTodo size={24} />}
              </div>
              {isArchive ? "Archive" : "Tasks"}
            </h2>
            <p className="text-slate-500 mt-1">Click a row to view details and update remarks.</p>
          </div>
          <div className="relative w-full md:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search AWB..."
              className="w-full bg-white border border-slate-200 pl-10 pr-4 py-2.5 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl shadow-sm flex-1 flex flex-col overflow-hidden">
          <div className="grid grid-cols-12 gap-4 px-6 py-4 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase tracking-wider shrink-0">
            <div className="col-span-2">AWB</div>
            <div className="col-span-2">Destination</div>
            <div className="col-span-2">Network</div>
            <div className="col-span-2">Ship Date</div>
            <div className="col-span-2">Aging</div>
            <div className="col-span-1">Status</div>
            <div className="col-span-1"></div>
          </div>
          
          <div className="overflow-y-auto flex-1 bg-slate-50/20">
            {data.length > 0 ? (
               data.map(item => <DataRow key={item.id} item={item} isArchive={isArchive} handleUpdateRemark={handleUpdateRemark} handleMarkDelivered={handleMarkDelivered} handleRevertToPending={handleRevertToPending} />)
            ) : (
               <div className="p-12 text-center text-slate-400 font-medium">No records found.</div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const GlobalSearch = () => {
    const [query, setQuery] = useState("");
    const [result, setResult] = useState(null);
    const [searched, setSearched] = useState(false);

    const handleSearch = () => {
      setSearched(true);
      const found = shipments.find((s) => s.awb.toLowerCase() === query.trim().toLowerCase());
      setResult(found || null);
    };

    return (
      <div className="p-8 max-w-4xl mx-auto h-full animate-in fade-in">
        <h2 className="text-3xl font-black text-slate-800 mb-6 flex items-center gap-3">
           <div className="p-2 rounded-lg bg-amber-500 text-white"><Search size={24} /></div>
           Global Search
        </h2>
        <div className="flex gap-3 mb-8">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            placeholder="Enter exact AWB Number..."
            className="flex-1 border border-slate-300 px-4 py-3 rounded-xl focus:ring-2 focus:ring-indigo-500 text-lg shadow-sm"
          />
          <button onClick={handleSearch} className="bg-indigo-600 text-white px-8 py-3 rounded-xl font-bold shadow-sm hover:bg-indigo-700">Search</button>
        </div>

        {searched && !result && (
          <div className="p-4 bg-rose-50 text-rose-600 rounded-xl border border-rose-100 font-medium flex items-center gap-3">
            <AlertCircle size={20} /> Shipment not found.
          </div>
        )}

        {result && (
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden animate-in slide-in-from-bottom-4">
             <DataRow item={result} isArchive={result.status === 'Delivered'} handleUpdateRemark={handleUpdateRemark} handleMarkDelivered={handleMarkDelivered} handleRevertToPending={handleRevertToPending} />
          </div>
        )}
      </div>
    );
  };

  const AddShipmentForm = () => {
    const [isUploading, setIsUploading] = useState(false);
    const [progress, setProgress] = useState(0);

    const handleFileUpload = async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      setIsUploading(true);
      setProgress(10);
      try {
        if (!window.XLSX) {
          await new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
            script.onload = resolve;
            script.onerror = reject;
            document.head.appendChild(script);
          });
        }
        setProgress(30);

        const XLSX = window.XLSX;
        const data = await file.arrayBuffer();
        const workbook = XLSX.read(new Uint8Array(data), { type: "array" });
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { defval: "" });
        
        setProgress(50);

        if (jsonData.length === 0) {
          window.alert("The file is empty.");
          setIsUploading(false);
          return;
        }

        const batch = writeBatch(db);
        let count = 0;

        jsonData.forEach((row) => {
          const awb = (row["AwbNo"] || row["AWB"] || "").toString().trim();
          if (!awb) return;

          let shipDate = formatDateToMMDDYYYY(row["ShipDate"]);
          
          const eventName = (row["EventName"] || row["Status"] || "").toString().trim() || "Created";
          const isDelivered = eventName.toLowerCase().includes("delivered");
          const status = isDelivered ? "Delivered" : "Pending";
          
          // Assuming Network is 4th column implicitly if keys aren't matched, but mostly they use header names.
          // Fallback logic for network if exact key isn't found, try to grab by object index if needed, but standard is by key
          const keys = Object.keys(row);
          const networkVal = row["Network"] || (keys.length > 3 ? row[keys[3]] : "");

          const docRef = doc(db, "artifacts", appId, "public", "data", "shipments", awb);
          const existingItem = shipments.find((s) => s.awb === awb);
          const historyLog = formatHistory(existingItem?.history || "", `[System Update] ${eventName}`, "System");

          batch.set(docRef, {
              awb: awb,
              shipDate: shipDate || existingItem?.shipDate || "",
              shpName: (row["ShpName"] || row["Shipper"] || "").toString() || existingItem?.shpName || "",
              network: networkVal.toString() || existingItem?.network || "",
              dest: (row["DestinationName"] || row["Destination"] || "").toString() || existingItem?.dest || "",
              pcs: (row["Pcs"] || row["Pieces"] || "").toString() || existingItem?.pcs || "",
              weight: (row["ChgWeight"] || row["Weight"] || "").toString() || existingItem?.weight || "",
              eventName: eventName,
              aging: calculateAging(shipDate || existingItem?.shipDate),
              status: status,
              history: historyLog,
              clientRemarks: existingItem?.clientRemarks || "",
              zephyrRemarks: existingItem?.zephyrRemarks || "",
            }, { merge: true });
          count++;
        });

        setProgress(80);
        await batch.commit();
        setProgress(100);
        
        setTimeout(() => {
          setIsAddOpen(false);
          setActiveTab("working");
          setIsUploading(false);
          setProgress(0);
        }, 800);
        
      } catch (error) {
        console.error("Upload error:", error);
        window.alert("Error processing file.");
        setIsUploading(false);
      }
    };

    return (
      <div className="space-y-6 text-center py-8">
        <div className="inline-flex bg-indigo-100 p-4 rounded-full text-indigo-600 mb-2">
           <Upload size={40} />
        </div>
        <h3 className="text-2xl font-black text-slate-800">Upload Data</h3>
        <p className="text-slate-500 max-w-sm mx-auto">Upload Excel or CSV file to update shipment statuses automatically.</p>
        
        <div className="mt-8 relative max-w-md mx-auto">
          <input
            type="file"
            accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
            onChange={handleFileUpload}
            disabled={isUploading}
            className="block w-full text-sm text-slate-500 file:mr-4 file:py-3 file:px-6 file:rounded-xl file:border-0 file:text-sm file:font-bold file:bg-indigo-600 file:text-white hover:file:bg-indigo-700 cursor-pointer bg-slate-50 rounded-xl border border-dashed border-slate-300 p-2"
          />
        </div>
        
        {isUploading && (
          <div className="max-w-md mx-auto mt-6">
            <div className="flex justify-between text-xs font-bold text-slate-500 mb-2">
              <span>Uploading...</span>
              <span>{progress}%</span>
            </div>
            <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
               <div className="h-full bg-indigo-600 transition-all duration-300 ease-out" style={{width: `${progress}%`}}></div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const AdminPanel = () => {
    const [isDeleting, setIsDeleting] = useState(false);
    
    const handleClearDB = async () => {
      if (appUser.role !== "Superior") return;
      if (!window.confirm("CRITICAL WARNING: This will delete ALL shipment data. Are you sure?")) return;
      if (window.prompt("Type 'DELETE' to confirm:") !== 'DELETE') return;
      
      setIsDeleting(true);
      try {
        const querySnapshot = await getDocs(collection(db, "artifacts", appId, "public", "data", "shipments"));
        const docs = querySnapshot.docs;
        
        // Chunk deletions because Firestore writeBatch has a 500 operation limit
        const chunkSize = 400;
        for (let i = 0; i < docs.length; i += chunkSize) {
          const chunk = docs.slice(i, i + chunkSize);
          const batch = writeBatch(db);
          chunk.forEach((docSnapshot) => {
            batch.delete(docSnapshot.ref);
          });
          await batch.commit();
        }
        
        window.alert("Database cleared successfully.");
      } catch(err) {
        console.error(err);
        window.alert("Failed to clear database.");
      } finally {
        setIsDeleting(false);
      }
    };

    return (
      <div className="space-y-8">
        <div className="bg-sky-50 text-sky-800 p-4 rounded-xl text-sm font-medium border border-sky-100 flex gap-3">
          <ShieldAlert className="shrink-0 text-sky-500" size={20} />
          <p>Logged in as <strong>{appUser.role}</strong> ({appUser.username}).</p>
        </div>
        
        {appUser.role === "Superior" && (
          <div className="bg-rose-50 border border-rose-200 p-6 rounded-xl">
            <h3 className="text-rose-800 font-bold mb-2 flex items-center gap-2"><Trash2 size={20}/> Danger Zone</h3>
            <p className="text-sm text-rose-600 mb-4">Permanently clear all shipment data from the system. Cannot be undone.</p>
            <button 
              onClick={handleClearDB} 
              disabled={isDeleting}
              className={`font-bold py-2 px-4 rounded-lg transition-colors text-white ${isDeleting ? 'bg-rose-400 cursor-not-allowed' : 'bg-rose-600 hover:bg-rose-700'}`}
            >
              {isDeleting ? 'Clearing...' : 'Clear All Data'}
            </button>
          </div>
        )}
      </div>
    );
  };

  const ExecReport = () => {
    // Generate Pie Chart Data specifically for networks with >0 volume
    const pieData = Object.entries(metrics.networkPie).reduce((acc, [k,v]) => {
      if(v > 0) acc[k] = v;
      return acc;
    }, {});
    const colors = ["#4F46E5", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#64748B", "#06B6D4", "#EC4899"];

    return (
      <div className="p-4 space-y-6">
         <div className="flex flex-col md:flex-row gap-8 items-start">
           <div className="flex-1 bg-slate-50 p-6 rounded-xl border border-slate-200 w-full">
              <h3 className="font-bold text-lg border-b pb-2 mb-4">Summary</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-slate-500">Monthly Volume</span><span className="font-bold text-indigo-600">{metrics.currentMonth}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Active Pending</span><span className="font-bold">{metrics.pendencies}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Critical (&gt;7d)</span><span className="font-bold text-rose-500">{metrics.critPend}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Healthy (&le;7d)</span><span className="font-bold text-emerald-500">{metrics.lessPend}</span></div>
                <div className="flex justify-between mt-4 pt-4 border-t font-bold text-lg"><span className="text-slate-800">Success Rate</span><span className="text-emerald-600">{metrics.successRate}</span></div>
              </div>
           </div>
           
           <div className="w-full md:w-64 flex flex-col items-center shrink-0">
             <h3 className="font-bold text-sm mb-4 text-slate-500 uppercase tracking-widest">Network Share</h3>
             <div className="w-48 h-48 mb-4">
               {Object.keys(pieData).length > 0 ? <PieChartSvg data={pieData} /> : <div className="w-full h-full rounded-full bg-slate-100"></div>}
             </div>
             <div className="flex flex-wrap gap-2 justify-center">
               {Object.keys(pieData).map((k, i) => (
                 <div key={k} className="flex items-center gap-1 text-[10px] font-bold">
                   <div className="w-3 h-3 rounded-full" style={{backgroundColor: colors[i % colors.length]}}></div>
                   {k}
                 </div>
               ))}
             </div>
           </div>
         </div>
         
         <div className="pt-4 border-t flex gap-4">
           <button onClick={() => window.print()} className="flex-1 bg-white border border-slate-300 py-3 rounded-lg font-bold flex items-center justify-center gap-2 hover:bg-slate-50">
             Print / PDF
           </button>
           <button onClick={() => setIsReportOpen(false)} className="flex-1 bg-indigo-600 text-white py-3 rounded-lg font-bold">
             Finished
           </button>
         </div>
      </div>
    );
  };

  // Auth Screen
  if (isAuthOpen) {
    const handleLogin = (e) => {
      e.preventDefault();
      const userField = e.target.username.value.trim().toLowerCase();
      const passField = e.target.password.value;
      const foundUser = usersList.find(u => u.id.toLowerCase() === userField || u.username.toLowerCase() === userField);

      if (foundUser && foundUser.password === passField) {
        setAppUser(foundUser);
        setIsAuthOpen(false);
      } else {
        window.alert("Invalid credentials.");
      }
    };
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900 text-slate-300">
        <form onSubmit={handleLogin} className="w-full max-w-sm p-8 bg-slate-800 rounded-2xl shadow-2xl space-y-4">
          <div className="text-center mb-8">
            <div className="inline-flex bg-indigo-500 p-3 rounded-xl text-white mb-4"><RefreshCw size={24}/></div>
            <h1 className="text-2xl font-black text-white">Zephyr Portal</h1>
          </div>
          <input name="username" required className="w-full bg-slate-900 border border-slate-700 p-3 rounded-xl outline-none focus:border-indigo-500 text-white" />
          <input name="password" type="password" required className="w-full bg-slate-900 border border-slate-700 p-3 rounded-xl outline-none focus:border-indigo-500 text-white" />
          <button type="submit" className="w-full bg-indigo-600 text-white font-bold py-3 rounded-xl hover:bg-indigo-500 pt-3">Login</button>
        </form>
      </div>
    );
  }

  // Loading Screen
  if (loading || !firebaseUser) return <div className="min-h-screen flex items-center justify-center"><RefreshCw className="animate-spin text-indigo-600" size={32} /></div>;

  return (
    <div className="flex h-screen bg-[#F8FAFC] overflow-hidden">
      {/* Sidebar - Auto Hide logic */}
      <div 
        className={`fixed md:relative z-30 h-full bg-slate-900 text-slate-300 shadow-2xl transition-all duration-300 ease-in-out ${isSidebarOpen ? 'w-64 translate-x-0' : 'w-0 md:w-16 -translate-x-full md:translate-x-0'} hover:w-64 flex flex-col group`}
        onMouseEnter={() => !isMobile && setIsSidebarOpen(true)}
        onMouseLeave={() => !isMobile && setIsSidebarOpen(false)}
      >
        <div className="p-4 border-b border-slate-800 flex items-center justify-center shrink-0">
           {isSidebarOpen ? (
             <h1 className="text-xl font-black text-white flex items-center gap-2 truncate whitespace-nowrap"><RefreshCw size={20} className="text-indigo-400"/> Zephyr</h1>
           ) : (
             <RefreshCw size={24} className="text-indigo-400"/>
           )}
        </div>
        
        <nav className="flex-1 py-4 space-y-2 overflow-y-auto overflow-x-hidden">
          <button onClick={() => {setActiveTab("dashboard"); isMobile && setIsSidebarOpen(false)}} className={`w-full flex items-center px-4 py-3 whitespace-nowrap transition-colors ${activeTab === 'dashboard' ? 'bg-indigo-600 text-white' : 'hover:bg-slate-800'}`}>
             <LayoutDashboard size={20} className="shrink-0 min-w-[20px]"/> <span className={`ml-4 transition-opacity ${isSidebarOpen ? 'opacity-100' : 'opacity-0'}`}>Dashboard</span>
          </button>
          <button onClick={() => {setActiveTab("working"); isMobile && setIsSidebarOpen(false)}} className={`w-full flex items-center px-4 py-3 whitespace-nowrap transition-colors ${activeTab === 'working' ? 'bg-indigo-600 text-white' : 'hover:bg-slate-800'}`}>
             <ListTodo size={20} className="shrink-0 min-w-[20px]"/> <span className={`ml-4 transition-opacity ${isSidebarOpen ? 'opacity-100' : 'opacity-0'}`}>Tasks</span>
          </button>
          <button onClick={() => {setActiveTab("archive"); isMobile && setIsSidebarOpen(false)}} className={`w-full flex items-center px-4 py-3 whitespace-nowrap transition-colors ${activeTab === 'archive' ? 'bg-indigo-600 text-white' : 'hover:bg-slate-800'}`}>
             <Archive size={20} className="shrink-0 min-w-[20px]"/> <span className={`ml-4 transition-opacity ${isSidebarOpen ? 'opacity-100' : 'opacity-0'}`}>Archive</span>
          </button>
          <button onClick={() => {setActiveTab("search"); isMobile && setIsSidebarOpen(false)}} className={`w-full flex items-center px-4 py-3 whitespace-nowrap transition-colors ${activeTab === 'search' ? 'bg-indigo-600 text-white' : 'hover:bg-slate-800'}`}>
             <Search size={20} className="shrink-0 min-w-[20px]"/> <span className={`ml-4 transition-opacity ${isSidebarOpen ? 'opacity-100' : 'opacity-0'}`}>Search</span>
          </button>
          
          <div className="my-4 border-t border-slate-800 w-full"></div>
          
          <button onClick={() => setIsAddOpen(true)} className="w-full flex items-center px-4 py-3 whitespace-nowrap text-emerald-400 hover:bg-slate-800">
             <Upload size={20} className="shrink-0 min-w-[20px]"/> <span className={`ml-4 transition-opacity ${isSidebarOpen ? 'opacity-100' : 'opacity-0'}`}>Upload Data</span>
          </button>
          <button onClick={() => setIsReportOpen(true)} className="w-full flex items-center px-4 py-3 whitespace-nowrap text-fuchsia-400 hover:bg-slate-800">
             <PieChart size={20} className="shrink-0 min-w-[20px]"/> <span className={`ml-4 transition-opacity ${isSidebarOpen ? 'opacity-100' : 'opacity-0'}`}>Exec Report</span>
          </button>
          {(appUser?.role === "Owner" || appUser?.role === "Superior") && (
            <button onClick={() => setIsAdminOpen(true)} className="w-full flex items-center px-4 py-3 whitespace-nowrap text-amber-400 hover:bg-slate-800">
               <ShieldAlert size={20} className="shrink-0 min-w-[20px]"/> <span className={`ml-4 transition-opacity ${isSidebarOpen ? 'opacity-100' : 'opacity-0'}`}>Admin</span>
            </button>
          )}
        </nav>
        
        <div className="p-4 border-t border-slate-800 shrink-0">
          <button onClick={() => {setAppUser(null); setIsAuthOpen(true);}} className="w-full flex items-center justify-center text-slate-400 hover:text-white transition-colors">
            <LogOut size={20}/>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col h-full overflow-hidden bg-slate-50 relative">
        {isMobile && (
          <div className="bg-white p-4 border-b flex items-center shadow-sm z-20">
            <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2"><Menu size={24}/></button>
            <span className="font-black text-slate-800 ml-2">Zephyr</span>
          </div>
        )}
        
        <div className="flex-1 overflow-y-auto">
          {activeTab === "dashboard" && <DashboardView />}
          {activeTab === "working" && <DataTable isArchive={false} />}
          {activeTab === "archive" && <DataTable isArchive={true} />}
          {activeTab === "search" && <GlobalSearch />}
        </div>
      </main>

      {/* Overlay for mobile sidebar */}
      {isMobile && isSidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-20" onClick={() => setIsSidebarOpen(false)}></div>
      )}

      {/* Modals */}
      <Modal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title="Upload Data">
        <AddShipmentForm />
      </Modal>

      <Modal isOpen={isReportOpen} onClose={() => setIsReportOpen(false)} title="Executive Report">
        <ExecReport />
      </Modal>

      <Modal isOpen={isAdminOpen} onClose={() => setIsAdminOpen(false)} title="Admin Panel">
        <AdminPanel />
      </Modal>
    </div>
  );
}