import React, { useState, useEffect } from 'react'
import {
  Bus, Users, Calendar, Clock, TrendingUp, AlertCircle,
  Search, Bell, Settings, Plus, Download, ChevronRight, FileText, X,
  GripVertical, ArrowUp, ArrowDown, Save, RefreshCcw, UserPlus, Activity
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

const ROUTES = ['1004번', '3002번', '3005번', '2000번', '109번']

function App() {
  const [activeTab, setActiveTab] = useState('dashboard')
  const [currentTime, setCurrentTime] = useState(new Date())
  const [stats, setStats] = useState([])
  const [dispatch, setDispatch] = useState([])
  const [rotation, setRotation] = useState({
    baseRotation: [],
    route: '1004번',
    referenceDate: '',
    offDayRules: { weekday: [], saturday: [], sunday: [] },
    shiftRules: { weekday: 1, saturday: 1, sunday: 1 }
  })
  const [selectedRoute, setSelectedRoute] = useState('1004번')
  const [loading, setLoading] = useState(true)
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [showSimulationModal, setShowSimulationModal] = useState(false);
  const [simulationData, setSimulationData] = useState(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0])
  const [previewData, setPreviewData] = useState([])
  const [targetRoute, setTargetRoute] = useState('전체')
  const [isGenerating, setIsGenerating] = useState(false)
  const [shiftAmount, setShiftAmount] = useState(1)
  const [shiftDirection, setShiftDirection] = useState('down')
  const [loadingRotation, setLoadingRotation] = useState(false)
  const [drivers, setDrivers] = useState([])
  const [loadingDrivers, setLoadingDrivers] = useState(false)
  const [allTimetables, setAllTimetables] = useState({})
  const [loadingTimetables, setLoadingTimetables] = useState(false)
  const [timetableRoute, setTimetableRoute] = useState('1004번')
  const [timetableDayType, setTimetableDayType] = useState('weekday')
  const [reserveSettings, setReserveSettings] = useState({ baseList: [], rotationRules: { offDays: {} }, referenceDate: '' })
  const [loadingReserves, setLoadingReserves] = useState(false)
  const [monthlyData, setMonthlyData] = useState([])
  const [loadingMonthly, setLoadingMonthly] = useState(false)
  const [monthlyYear, setMonthlyYear] = useState(new Date().getFullYear())
  const [monthlyMonth, setMonthlyMonth] = useState(new Date().getMonth() + 1)

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000)
    const fetchData = async () => {
      try {
        const [statsRes, dispatchRes] = await Promise.all([
          fetch('http://localhost:3001/api/stats'),
          fetch('http://localhost:3001/api/dispatch')
        ])
        const statsData = await statsRes.json()
        const dispatchData = await dispatchRes.json()
        setStats([
          { label: '전체 노선', value: '5', icon: Bus, color: 'text-blue-500', bg: 'bg-blue-50' },
          { label: '운행 기사', value: statsData.operatingDrivers.toString(), icon: Users, color: 'text-green-500', bg: 'bg-green-50' },
          { label: '오늘 휴무', value: statsData.offToday.toString(), icon: Calendar, color: 'text-orange-500', bg: 'bg-orange-50' },
          { label: '미배차 차량', value: statsData.unassignedVehicles.toString(), icon: AlertCircle, color: 'text-red-500', bg: 'bg-red-50' },
        ])
        setDispatch(dispatchData)
      } catch (error) { console.error(error) } finally { setLoading(false) }
    }
    fetchData()

    const fetchDrivers = async () => {
      setLoadingDrivers(true)
      try {
        const res = await fetch('http://localhost:3001/api/drivers')
        const data = await res.json()
        setDrivers(data)
      } catch (e) { console.error(e) } finally { setLoadingDrivers(false) }
    }
    fetchDrivers()

    const fetchTimetables = async () => {
      setLoadingTimetables(true)
      try {
        const res = await fetch('http://localhost:3001/api/timetables')
        const data = await res.json()
        setAllTimetables(data)
      } catch (e) { console.error(e) } finally { setLoadingTimetables(false) }
    }
    fetchTimetables()

    const fetchReserves = async () => {
      setLoadingReserves(true)
      try {
        const res = await fetch('http://localhost:3001/api/reserve-settings')
        const data = await res.json()
        setReserveSettings(data)
      } catch (e) { console.error(e) } finally { setLoadingReserves(false) }
    }
    fetchReserves()

    const fetchMonthly = async () => {
      setLoadingMonthly(true);
      try {
        const year = new Date().getFullYear();
        const month = new Date().getMonth() + 1;
        const res = await fetch(`http://localhost:3001/api/monthly-schedule/get?year=${year}&month=${month}`);
        if (res.ok) {
          const data = await res.json();
          setMonthlyData(data.data);
        }
      } catch (e) { console.error(e); } finally { setLoadingMonthly(false); }
    };
    fetchMonthly();

    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    const fetchRotation = async () => {
      setLoadingRotation(true)
      const res = await fetch(`http://localhost:3001/api/rotation?route=${encodeURIComponent(selectedRoute)}`)
      const data = await res.json()
      setRotation(data)
      setLoadingRotation(false)
    }
    fetchRotation()
  }, [selectedRoute])

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (active.id !== over.id) {
      setRotation((prev) => {
        // active.id is "car-index"
        const oldIndex = parseInt(active.id.split('-').pop());
        const newIndex = parseInt(over.id.split('-').pop());

        const newBaseRotation = arrayMove(prev.baseRotation, oldIndex, newIndex);
        return {
          ...prev,
          baseRotation: newBaseRotation
        };
      });
    }
  }

  const shiftRotation = (amount) => {
    setRotation(prev => {
      const arr = [...prev.baseRotation];
      if (amount > 0) { // Down
        for (let i = 0; i < amount; i++) arr.push(arr.shift());
      } else { // Up
        for (let i = 0; i < Math.abs(amount); i++) arr.unshift(arr.pop());
      }
      return { ...prev, baseRotation: arr };
    });
  }

  const saveRotationSettings = async () => {
    try {
      const res = await fetch('http://localhost:3001/api/settings/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ route: selectedRoute, settings: rotation })
      })
      const result = await res.json()
      alert(result.message)
    } catch (e) { alert('저장 실패: ' + e.message) }
  }

  const saveTimetables = async (route, dayType, data) => {
    try {
      const res = await fetch('http://localhost:3001/api/timetables/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          route,
          timetables: {
            ...(allTimetables[route] || {}),
            [dayType]: data
          }
        })
      })
      const result = await res.json()
      setAllTimetables(prev => ({
        ...prev,
        [route]: { ...(prev[route] || {}), [dayType]: data }
      }))
      alert(result.message)
    } catch (e) { alert('시간표 저장 실패: ' + e.message) }
  }

  const toggleOffDayRank = (dayType, rank) => {
    setRotation(prev => {
      const current = prev.offDayRules[dayType] || [];
      const updated = current.includes(rank) ? current.filter(r => r !== rank) : [...current, rank].sort((a, b) => a - b);
      return { ...prev, offDayRules: { ...prev.offDayRules, [dayType]: updated } };
    });
  }

  const handleGeneratePreview = async () => {
    console.log("DEBUG: 배차 생성 시작", { date: selectedDate, route: targetRoute });
    setIsGenerating(true)
    try {
      const res = await fetch('http://localhost:3001/api/dispatch/generate-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: selectedDate, route: targetRoute })
      })
      console.log("DEBUG: 서버 응답 상태", res.status);
      if (!res.ok) {
        const errorText = await res.text();
        console.error("DEBUG: 서버 에러 응답", errorText);
        throw new Error(`서버 에러 (${res.status}): ${errorText}`);
      }
      const data = await res.json()
      console.log("DEBUG: 받은 데이터", data);
      setPreviewData(data)
    } catch (error) {
      console.error("DEBUG: fetch 에러", error);
      alert("배차 생성 중 에러가 발생했습니다: " + error.message);
    } finally {
      setIsGenerating(false);
      console.log("DEBUG: 배차 생성 종료");
    }
  }

  const handleConfirmDispatch = async () => {
    if (!previewData.length) return;
    setIsGenerating(true);
    try {
      const res = await fetch('http://localhost:3001/api/dispatch/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: selectedDate, dispatchData: previewData })
      });
      const result = await res.json();
      if (result.success) {
        alert(result.message);
        setShowGenerateModal(false);
        // Page reload to refresh stats/dashboard
        window.location.reload();
      } else {
        throw new Error(result.error || "저장 중 알 수 없는 에러가 발생했습니다.");
      }
    } catch (error) {
      alert("배차 저장 실패: " + error.message);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSimulateMonth = async () => {
    setIsSimulating(true);
    setSimulationData(null);
    setShowSimulationModal(true);
    try {
      const year = selectedDate.split('-')[0];
      const month = selectedDate.split('-')[1];
      const res = await fetch(`http://localhost:3001/api/reserve-simulation?year=${year}&month=${month}`);
      const data = await res.json();
      setSimulationData(data);
    } catch (e) {
      alert('시뮬레이션 실패: ' + e.message);
    } finally {
      setIsSimulating(false);
    }
  };

  const handleDownloadExcel = () => {
    if (!previewData.length) return;
    try {
      // Grouping for Excel matches the sheet format
      const carGroups = {};
      previewData.forEach(item => {
        const key = `${item.route}-${item.order}-${item.car}`;
        if (!carGroups[key]) carGroups[key] = { '노선': item.route, '순번': item.order, '차번': item.car, '오전': '', '오후': '', '비고': item.status === '공석' ? '공석' : '' };
        if (item.type === '오전') carGroups[key]['오전'] = item.driver;
        else if (item.type === '오후') carGroups[key]['오후'] = item.driver;
      });
      const data = Object.values(carGroups).sort((a, b) => a['노선'].localeCompare(b['노선']) || parseInt(a['순번']) - parseInt(b['순번']));

      const worksheet = window.XLSX.utils.json_to_sheet(data);
      const workbook = window.XLSX.utils.book_new();
      window.XLSX.utils.book_append_sheet(workbook, worksheet, "일일배차표");
      window.XLSX.writeFile(workbook, `일일배차표_${selectedDate}.xlsx`);
    } catch (e) {
      alert("엑셀 다운로드 중 오류가 발생했습니다: " + e.message);
    }
  }

  const handlePrint = async () => {
    if (!previewData.length) return;

    // Determine day type for the selectedDate once
    const d = new Date(selectedDate);
    const dayOfWeek = d.getDay();
    let isHoliday = false;
    try {
      const hRes = await fetch(`http://localhost:3001/api/is-holiday?date=${selectedDate}`);
      const hData = await hRes.json();
      isHoliday = hData.isHoliday;
    } catch (e) { console.error("Holiday check failed:", e); }

    let dayType = 'weekday';
    if (dayOfWeek === 0 || isHoliday) dayType = 'sunday';
    else if (dayOfWeek === 6) dayType = 'saturday';

    const carGroups = {};
    previewData.forEach(item => {
      const key = `${item.route}-${item.order}-${item.car}`;
      if (!carGroups[key]) carGroups[key] = { route: item.route, order: item.order, car: item.car, am: '', pm: '', note: item.note || (item.status === '공석' ? '공석' : '') };
      if (item.type === '오전') carGroups[key].am = item.driver;
      else if (item.type === '오후') carGroups[key].pm = item.driver;

      const routeData = allTimetables[item.route] || {};

      // Determine effective dayType for this item
      let effectiveDayType = dayType;
      if (item.route === '1004번' && (item.note?.includes('심야') || item.status?.includes('심야'))) {
        effectiveDayType = 'night';
      }

      const routeTimes = routeData[effectiveDayType] || {};
      const orderTimes = routeTimes[item.order] || ['', '', '', '', '', ''];
      carGroups[key].times = orderTimes;
    });
    const sortedData = Object.values(carGroups)
      .sort((a, b) => a.route.localeCompare(b.route) || parseInt(a.order) - parseInt(b.order));

    const routeCounts = {};
    const ROUTES_LIST = ['1004번', '3002번', '3005번', '109번', '2000번'];
    ROUTES_LIST.forEach(r => routeCounts[r] = sortedData.filter(d => d.route === r).length);
    const totalCount = Object.values(routeCounts).reduce((a, b) => a + b, 0);

    const printWindow = window.open('', '_blank');
    const html = `
      <html>
        <head>
          <title>일일배차표 - ${selectedDate}</title>
          <style>
            @page { size: A4 portrait; margin: 5mm; }
            body { 
              font-family: "Malgun Gothic", "Dotum", sans-serif; 
              padding: 0; margin: 0; 
              font-size: 8px; color: #000; 
              line-height: 1.0;
            }
            table { width: 100%; border-collapse: collapse; table-layout: fixed; margin-bottom: 5px; }
            td, th { 
              border: 1px solid #000; 
              padding: 1px; 
              text-align: center; 
              vertical-align: middle;
              overflow: hidden;
              height: 16px;
            }
            .title-section { border: none; margin-bottom: 2px; }
            .title-cell { font-size: 18px; font-weight: bold; text-decoration: underline; letter-spacing: 12px; border: none !important; }
            .date-cell { text-align: left !important; border: none !important; font-weight: bold; font-size: 10px; }
            .label-gray { background-color: #f2f2f2; font-weight: bold; }
            .main-header { font-weight: bold; background-color: #f2f2f2; font-size: 8px; }
            .route-cell { font-weight: bold; font-size: 8px; background-color: #fafafa; }
            .car-cell { font-family: "Courier New", monospace; font-weight: bold; }
            .driver-name { font-weight: bold; font-size: 9px; }
            .empty-slot { color: #ccc; font-weight: normal; }
            .approval-table { width: 350px; float: right; margin-bottom: 5px; }
            .summary-table { width: 100%; margin-top: 5px; }
            .summary-table td { font-size: 7.5px; height: 14px; }
          </style>
        </head>
        <body>
          <table class="title-section">
            <tr>
              <td class="date-cell" style="width:200px">${selectedDate.replace(/-/g, '. ')}</td>
              <td class="title-cell">배 차 일 지</td>
              <td style="width:350px; border:none; vertical-align:top;">
                <table class="approval-table">
                  <tr class="label-gray">
                    <td rowspan="2" style="width:40px">결 제</td>
                    <td>담 당</td><td>계 장</td><td>대 리</td><td>이 사</td><td>이사</td><td>사장</td>
                  </tr>
                  <tr style="height:35px">
                    <td></td><td></td><td></td><td></td><td></td><td></td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>

          <div style="font-weight:bold; font-size:10px; margin-bottom:3px">배차일지 ${selectedDate.split('-')[0]}년 ${selectedDate.split('-')[1]}월 ${selectedDate.split('-')[2]}일</div>

          <table>
            <colgroup>
              <col style="width: 55px;"> <col style="width: 25px;"> <col style="width: 50px;"> 
              <col style="width: 45px;"> <col style="width: 45px;"> 
              <col style="width: 38px;"> <col style="width: 38px;"> <col style="width: 38px;"> 
              <col style="width: 38px;"> <col style="width: 38px;"> <col style="width: 38px;"> 
              <col style="width: 80px;">
            </colgroup>
            <tr class="main-header">
              <td rowspan="2">노선</td> <td rowspan="2">순번</td> <td rowspan="2">차번</td> 
              <td colspan="2">승무원</td> <td colspan="6">운행 시각 (회차별)</td> <td rowspan="2">비 고</td>
            </tr>
            <tr class="main-header">
              <td>오전</td> <td>오후</td>
              <td>1회</td><td>2회</td><td>3회</td><td>4회</td><td>5회</td><td>6회</td>
            </tr>
            ${sortedData.map(item => `
              <tr>
                <td class="route-cell">${item.route}</td>
                <td>${item.order}</td>
                <td class="car-cell">${item.car}</td>
                <td class="driver-name ${item.am ? '' : 'empty-slot'}">${item.am || '-'}</td>
                <td class="driver-name ${item.pm ? '' : 'empty-slot'}">${item.pm || '-'}</td>
                ${(item.times || ['', '', '', '', '', '']).map(t => `<td>${t}</td>`).join('')}
                <td style="text-align:left; padding-left:2px; font-size:7.5px; white-space:nowrap;">${item.note}</td>
              </tr>
            `).join('')}
          </table>

          <table class="summary-table">
            <colgroup>
              <col style="width:80px"> <col style="width:40px"> <col style="width:40px"> <col style="width:40px">
              <col style="width:40px"> <col style="width:40px"> <col style="width:40px"> <col style="width:40px">
            </colgroup>
            <tr class="label-gray">
              <td>운행계통</td><td>1004</td><td>3002</td><td>3005</td><td>109</td><td>2000</td><td>예비</td><td>합계</td>
            </tr>
            <tr>
              <td>기준(평일)</td><td>11</td><td>8</td><td>7</td><td>2</td><td>2</td><td>1</td><td>31</td>
            </tr>
            <tr>
              <td>현재(실배차)</td>
              <td>${routeCounts['1004번'] || 0}</td>
              <td>${routeCounts['3002번'] || 0}</td>
              <td>${routeCounts['3005번'] || 0}</td>
              <td>${routeCounts['109번'] || 0}</td>
              <td>${routeCounts['2000번'] || 0}</td>
              <td>1</td>
              <td style="font-weight:bold">${totalCount + 1}</td>
            </tr>
          </table>

          <table class="summary-table" style="width:300px; float:left; margin-top:5px">
            <tr class="label-gray">
              <td colspan="2">총 원</td><td colspan="2">휴무자</td><td colspan="4">비고(기타)</td>
            </tr>
            <tr>
              <td style="width:40px">66</td><td style="width:40px">오후</td>
              <td style="width:40px">15</td><td style="width:40px">오전</td>
              <td colspan="4"></td>
            </tr>
          </table>

          <script>window.onload = () => { window.print(); };</script>
        </body>
      </html>
    `;
    printWindow.document.write(html);
    printWindow.document.close();
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#f8fafc] dark:bg-[#0f172a]">
      <aside className="w-64 glass border-r h-full flex flex-col z-20">
        <div className="p-8 flex items-center gap-3">
          <div className="w-10 h-10 bg-primary-600 rounded-xl flex items-center justify-center shadow-lg"><Bus className="text-white w-6 h-6" /></div>
          <div><h2 className="text-xl font-bold tracking-tight text-slate-800 dark:text-white">태영버스</h2><p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Gimhae Dispatch</p></div>
        </div>
        <nav className="flex-1 px-4 space-y-1 mt-4">
          <SidebarItem icon={TrendingUp} label="대시보드" active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} />
          <SidebarItem icon={Calendar} label="배차 관리" active={activeTab === 'dispatch'} onClick={() => setActiveTab('dispatch')} />
          <SidebarItem icon={FileText} label="순번 관리" active={activeTab === 'rotation'} onClick={() => setActiveTab('rotation')} />
          <SidebarItem icon={Calendar} label="월배차 편집" active={activeTab === 'monthlyEditor'} onClick={() => setActiveTab('monthlyEditor')} />
          <SidebarItem icon={UserPlus} label="비전속 관리" active={activeTab === 'reserve'} onClick={() => setActiveTab('reserve')} />
          <SidebarItem icon={Clock} label="시간표 관리" active={activeTab === 'timetable'} onClick={() => setActiveTab('timetable')} />
          <SidebarItem icon={Users} label="기사님 명단" active={activeTab === 'drivers'} onClick={() => setActiveTab('drivers')} />
        </nav>
      </aside>

      <main className="flex-1 overflow-y-auto relative bg-[#f1f5f9] dark:bg-[#020617]">
        <header className="sticky top-0 z-10 glass px-10 py-6 flex items-center justify-between">
          <div><h1 className="text-2xl font-bold text-slate-800 dark:text-white">{activeTab === 'rotation' ? '차량 순번 관리 🔄' : '반갑습니다, 주인님 👋'}</h1></div>
          <div className="flex items-center gap-4"><div className="w-10 h-10 bg-slate-200 rounded-full border-2 border-white overflow-hidden shadow-sm"><img src="https://api.dicebear.com/7.x/avataaars/svg?seed=Lucky" alt="avatar" /></div></div>
        </header>

        <div className="px-10 py-8 max-w-7xl mx-auto space-y-8">
          {activeTab === 'dashboard' ? (
            <div className="space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {stats.map((stat, i) => (
                  <div key={stat.label} className="premium-card bg-white dark:bg-slate-800/80 p-6 flex items-center gap-4 shadow-sm">
                    <div className={`p-4 ${stat.bg} rounded-2xl`}><stat.icon className={`w-8 h-8 ${stat.color} `} /></div>
                    <div><p className="text-xs font-bold text-slate-400 uppercase tracking-widest">{stat.label}</p><p className="text-3xl font-black mt-1 text-slate-800 dark:text-white tracking-tight">{stat.value}</p></div>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 premium-card bg-white dark:bg-slate-800/80 p-0 overflow-hidden shadow-sm border border-slate-200/50">
                  <div className="p-6 border-b border-slate-100 dark:border-slate-700 font-bold text-lg flex items-center gap-2">실시간 배차 현황</div>
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 dark:bg-slate-900/50 text-slate-500 text-[10px] font-bold uppercase tracking-widest"><tr className="border-b dark:border-slate-700/50"><th className="px-6 py-4">노선</th><th className="px-6 py-4">차량</th><th className="px-6 py-4">성명</th><th className="px-6 py-4">시간</th><th className="px-6 py-4">상태</th></tr></thead>
                    <tbody>{loading ? <tr><td colSpan="5" className="px-6 py-10 text-center">불러오는 중...</td></tr> : dispatch.slice(0, 10).map(item => (<tr key={item.id} className="border-b dark:border-slate-700/50 hover:bg-slate-50 dark:hover:bg-slate-800/50"><td className="px-6 py-4 font-bold">{item.route}</td><td className="px-6 py-4 font-mono">{item.car}</td><td className="px-6 py-4 font-semibold">{item.driver}</td><td className="px-6 py-4 text-xs text-slate-500">{item.time}</td><td className="px-6 py-4 text-xs font-bold">{item.status}</td></tr>))}</tbody>
                  </table>
                </div>
                <div className="premium-card bg-gradient-to-br from-primary-600 to-indigo-900 text-white p-8 shadow-xl shadow-primary-500/20 flex flex-col justify-between">
                  <div><h3 className="text-2xl font-black mb-2">지능형 배차 엔진</h3><p className="text-primary-100/80 text-sm font-medium leading-relaxed">전 노선 순번과 휴차 규칙을 분석하여 최적의 배차표를 자동 생성합니다.</p></div>
                  <button onClick={() => { setShowGenerateModal(true); setPreviewData([]); }} className="mt-8 py-4 bg-white text-primary-900 rounded-2xl font-black hover:bg-primary-50 transition-all shadow-lg active:scale-95">배차 생성 시작하기</button>
                </div>
              </div>
            </div>
          ) : activeTab === 'dispatch' ? (
            <div className="space-y-6">
              <div className="flex flex-wrap gap-2">
                {ROUTES.map(r => (
                  <button key={r} onClick={() => setTargetRoute(r)} className={`px-6 py-3 rounded-2xl font-bold text-sm transition-all ${targetRoute === r ? 'bg-primary-600 text-white shadow-lg' : 'bg-white dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700 hover:border-primary-300'} `}>{r}</button>
                ))}
              </div>
              <div className="premium-card bg-white dark:bg-slate-800 p-8 shadow-sm">
                <div className="flex items-center justify-between mb-8">
                  <div>
                    <h3 className="text-xl font-bold">상세 배차 현황 📋</h3>
                    <p className="text-sm text-slate-500 mt-1">{targetRoute === '전체' ? '전체 노선' : targetRoute}의 오늘 배차표입니다.</p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => window.print()} className="px-4 py-2 bg-slate-100 dark:bg-slate-700 rounded-xl font-bold text-sm">인쇄</button>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 dark:bg-slate-900/50 text-slate-500 text-[10px] font-bold uppercase tracking-widest">
                      <tr className="border-b dark:border-slate-700/50">
                        <th className="px-6 py-4">노선</th>
                        <th className="px-6 py-4">순번</th>
                        <th className="px-6 py-4">차량</th>
                        <th className="px-6 py-4">구분</th>
                        <th className="px-6 py-4">성명</th>
                        <th className="px-6 py-4">상태</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dispatch
                        .filter(item => targetRoute === '전체' || item.route === targetRoute)
                        .map(item => (
                          <tr key={item.id} className="border-b dark:border-slate-700/50 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                            <td className="px-6 py-4 font-bold">{item.route}</td>
                            <td className="px-6 py-4"><span className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center font-bold text-[10px]">{item.order}</span></td>
                            <td className="px-6 py-4 font-mono">{item.car}</td>
                            <td className="px-6 py-4"><span className={`px-3 py-1 rounded-full font-black text-[10px] ${item.type === '오전' ? 'bg-blue-100 text-blue-600' : 'bg-orange-100 text-orange-600'} `}>{item.type}</span></td>
                            <td className="px-6 py-4 font-semibold">{item.driver}</td>
                            <td className="px-6 py-4 font-bold text-xs">{item.status}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : activeTab === 'timetable' ? (
            <div className="space-y-6">
              <div className="flex flex-wrap gap-2">
                {ROUTES.map(r => (
                  <button key={r} onClick={() => setTimetableRoute(r)} className={`px-6 py-3 rounded-2xl font-bold text-sm transition-all ${timetableRoute === r ? 'bg-primary-600 text-white shadow-lg' : 'bg-white dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700 hover:border-primary-300'} `}>{r}</button>
                ))}
              </div>
              <div className="premium-card bg-white dark:bg-slate-800 p-8 shadow-sm">
                <div className="flex items-center justify-between mb-8">
                  <div>
                    <h3 className="text-xl font-bold">노선별 시간표 설정 ⏱️</h3>
                    <p className="text-sm text-slate-500 mt-1">{timetableRoute}의 평일/토요일/일요일 순번별 운행 시각을 설정합니다.</p>
                  </div>
                  <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-2xl gap-1">
                    {[
                      { id: 'weekday', label: '평일' },
                      { id: 'saturday', label: '토요일' },
                      { id: 'sunday', label: '일요일/공휴일' },
                      ...(timetableRoute === '1004번' ? [{ id: 'night', label: '심야' }] : [])
                    ].map(type => (
                      <button
                        key={type.id}
                        onClick={() => setTimetableDayType(type.id)}
                        className={`px-6 py-2 rounded-xl text-xs font-black transition-all ${timetableDayType === type.id ? 'bg-white dark:bg-slate-800 text-primary-600 shadow-sm' : 'text-slate-400'} `}
                      >
                        {type.label}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => saveTimetables(timetableRoute, timetableDayType, (allTimetables[timetableRoute] || {})[timetableDayType] || {})}
                    className="flex items-center gap-2 px-6 py-3 bg-green-600 text-white rounded-xl font-bold shadow-lg hover:bg-green-700 active:scale-95 transition-all"
                  >
                    <Save className="w-4 h-4" /> 저장하기
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 dark:bg-slate-900/50 text-slate-500 text-[10px] font-bold uppercase tracking-widest">
                      <tr className="border-b dark:border-slate-700/50">
                        <th className="px-4 py-4 w-16 text-center">순번</th>
                        {[1, 2, 3, 4, 5, 6].map(n => <th key={n} className="px-4 py-4 text-center">{n}회차</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {Array.from({ length: 12 }, (_, i) => i + 1).map(rank => {
                        const routeData = allTimetables[timetableRoute] || {};
                        const dayTypeData = routeData[timetableDayType] || {};
                        const rowTimes = dayTypeData[rank] || ['', '', '', '', '', ''];
                        return (
                          <tr key={rank} className="border-b dark:border-slate-700/50 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                            <td className="px-4 py-3 font-black text-primary-600 bg-primary-50/30 text-center">{rank}</td>
                            {[0, 1, 2, 3, 4, 5].map(idx => (
                              <td key={idx} className="px-2 py-2">
                                <input
                                  type="text"
                                  value={rowTimes[idx] || ''}
                                  placeholder="00:00"
                                  onChange={(e) => {
                                    const newTimes = [...rowTimes];
                                    newTimes[idx] = e.target.value;

                                    const newDayTypeData = { ...dayTypeData, [rank]: newTimes };
                                    const newRouteData = { ...routeData, [timetableDayType]: newDayTypeData };
                                    setAllTimetables(prev => ({ ...prev, [timetableRoute]: newRouteData }));
                                  }}
                                  className="w-full p-2 bg-slate-50 border border-transparent focus:border-primary-400 rounded-lg text-sm text-center outline-none transition-all"
                                />
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : activeTab === 'drivers' ? (
            <div className="premium-card bg-white dark:bg-slate-800/80 shadow-sm overflow-hidden">
              <div className="p-8 border-b dark:border-slate-700 flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-bold">기사님 명단 📋</h3>
                  <p className="text-sm text-slate-500 mt-1">월배차 시트에서 불러온 활동 중인 기사님 목록입니다.</p>
                </div>
                <div className="bg-primary-50 text-primary-600 px-4 py-2 rounded-xl font-bold text-sm">
                  총 {drivers.length}명
                </div>
              </div>
              <table className="w-full text-left">
                <thead className="bg-slate-50 dark:bg-slate-900/50 text-slate-500 text-[10px] font-bold uppercase tracking-widest">
                  <tr className="border-b dark:border-slate-700/50">
                    <th className="px-8 py-4">순번(임시)</th>
                    <th className="px-8 py-4">성명</th>
                    <th className="px-8 py-4">배정 차량</th>
                    <th className="px-8 py-4">상태</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingDrivers ? (
                    <tr><td colSpan="4" className="px-8 py-20 text-center">불러오는 중...</td></tr>
                  ) : drivers.length === 0 ? (
                    <tr><td colSpan="4" className="px-8 py-20 text-center">데이터를 찾을 수 없습니다.</td></tr>
                  ) : (
                    drivers.map((driver, i) => (
                      <tr key={i} className="border-b dark:border-slate-700/50 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="px-8 py-4 font-mono text-slate-400">{i + 1}</td>
                        <td className="px-8 py-4 font-bold">{driver.name}</td>
                        <td className="px-8 py-4 font-mono font-semibold">{driver.car || '-'}</td>
                        <td className="px-8 py-4">
                          <span className="px-2 py-1 bg-green-100 text-green-700 rounded-lg text-[10px] font-bold">활동 중</span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : activeTab === 'reserve' ? (
            <div className="space-y-6">
              <div className="premium-card bg-white dark:bg-slate-800 p-8 shadow-sm">
                <div className="flex items-center justify-between mb-8">
                  <div>
                    <h3 className="text-xl font-bold">비전속(예비) 기사 로테이션 설정 🔄</h3>
                    <p className="text-sm text-slate-500 mt-1">예비 기사님들의 휴무일과 자동 배차 규칙을 관리합니다.</p>
                  </div>
                  <div className="flex gap-3">
                    <button
                      onClick={handleSimulateMonth}
                      className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold shadow-lg hover:bg-indigo-700 active:scale-95 transition-all"
                    >
                      <Activity className="w-4 h-4" /> 한 달 시뮬레이션
                    </button>
                    <button
                      onClick={async () => {
                        try {
                          const res = await fetch('http://localhost:3001/api/reserve-settings/update', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(reserveSettings)
                          })
                          const result = await res.json()
                          alert(result.message)
                        } catch (e) { alert('저장 실패: ' + e.message) }
                      }}
                      className="flex items-center gap-2 px-6 py-3 bg-primary-600 text-white rounded-xl font-bold shadow-lg hover:bg-primary-700 active:scale-95 transition-all"
                    >
                      <Save className="w-4 h-4" /> 설정 저장하기
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {(reserveSettings.baseList || []).map((name, idx) => {
                    const offDays = reserveSettings.rotationRules?.offDays?.[name] || [];
                    return (
                      <div key={name} className="p-4 border dark:border-slate-700 rounded-2xl bg-slate-50/50 dark:bg-slate-900/50">
                        <div className="flex items-center justify-between mb-3">
                          <span className="font-bold text-slate-700 dark:text-slate-200">{idx + 1}. {name}</span>
                          <span className="text-[10px] font-black px-2 py-0.5 bg-primary-100 text-primary-600 rounded-md">비전속</span>
                        </div>
                        <div className="flex flex-wrap gap-1 mb-3">
                          {['월', '화', '수', '목', '금', '토', '일'].map(day => {
                            const isOff = offDays.includes(day);
                            return (
                              <button
                                key={day}
                                onClick={() => {
                                  const newOffDays = isOff ? offDays.filter(d => d !== day) : [...offDays, day];
                                  setReserveSettings(prev => ({
                                    ...prev,
                                    rotationRules: {
                                      ...prev.rotationRules,
                                      offDays: {
                                        ...(prev.rotationRules.offDays || {}),
                                        [name]: newOffDays
                                      }
                                    }
                                  }));
                                }}
                                className={`w-8 h-8 rounded-lg text-[10px] font-bold transition-all ${isOff ? 'bg-red-500 text-white shadow-inner' : 'bg-white dark:bg-slate-800 text-slate-400 border border-slate-200 dark:border-slate-700'} `}
                              >
                                {day}
                              </button>
                            );
                          })}
                        </div>

                        <div className="mt-4 border-t dark:border-slate-700 pt-3">
                          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">결근계(특정 날짜 휴무)</p>
                          <div className="flex flex-wrap gap-1">
                            {(reserveSettings.rotationRules?.specificOffDates?.[name] || []).map(date => (
                              <span key={date} className="flex items-center gap-1 px-2 py-1 bg-red-50 text-red-600 rounded-md text-[10px] font-black border border-red-100">
                                {date.split('-').slice(1).join('/')}
                                <X className="w-2.5 h-2.5 cursor-pointer hover:text-red-800" onClick={() => {
                                  const newList = (reserveSettings.rotationRules.specificOffDates[name] || []).filter(d => d !== date);
                                  setReserveSettings(prev => ({
                                    ...prev,
                                    rotationRules: {
                                      ...prev.rotationRules,
                                      specificOffDates: {
                                        ...(prev.rotationRules.specificOffDates || {}),
                                        [name]: newList
                                      }
                                    }
                                  }));
                                }} />
                              </span>
                            ))}
                            <button className="px-2 py-1 bg-slate-100 dark:bg-slate-800 text-slate-500 rounded-md text-[10px] font-black border border-dashed border-slate-300 dark:border-slate-600 hover:bg-slate-200" onClick={() => {
                              const date = prompt('결근 날짜를 입력하세요 (예: 2026-03-11)');
                              if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
                                const currentDates = reserveSettings.rotationRules?.specificOffDates?.[name] || [];
                                if (!currentDates.includes(date)) {
                                  setReserveSettings(prev => ({
                                    ...prev,
                                    rotationRules: {
                                      ...prev.rotationRules,
                                      specificOffDates: {
                                        ...(prev.rotationRules.specificOffDates || {}),
                                        [name]: [...currentDates, date]
                                      }
                                    }
                                  }));
                                }
                              } else if (date) {
                                alert('날짜 형식이 올바르지 않습니다 (YYYY-MM-DD)');
                              }
                            }}>+ 날짜 추가</button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : activeTab === 'monthlyEditor' ? (
            <div className="space-y-6">
              <div className="premium-card bg-white dark:bg-slate-800 p-8 shadow-sm">
                <div className="flex items-center justify-between mb-8">
                  <div>
                    <h3 className="text-xl font-bold">월배차(Monthly Batch) 직접 편집 ✍️</h3>
                    <p className="text-sm text-slate-500 mt-1">기사님들의 월간 근무 형태를 관리합니다. 변경 사항은 자동 배차에 즉시 반영됩니다.</p>
                  </div>
                  <div className="flex gap-3">
                    <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-900 p-2 rounded-xl">
                      <input type="number" value={monthlyYear} onChange={e => setMonthlyYear(parseInt(e.target.value))} className="w-20 bg-transparent font-bold text-center outline-none" />
                      <span className="text-slate-400">년</span>
                      <select value={monthlyMonth} onChange={e => setMonthlyMonth(parseInt(e.target.value))} className="bg-transparent font-bold outline-none">
                        {Array.from({ length: 12 }, (_, i) => i + 1).map(m => <option key={m} value={m}>{m}월</option>)}
                      </select>
                      <button onClick={async () => {
                        setLoadingMonthly(true);
                        try {
                          const res = await fetch(`http://localhost:3001/api/monthly-schedule/get?year=${monthlyYear}&month=${monthlyMonth}`);
                          if (res.ok) {
                            const data = await res.json();
                            setMonthlyData(data.data);
                          } else {
                            setMonthlyData([]);
                            alert('해당 월의 데이터가 없습니다. 구글 시트에서 가져오기를 실행해 주세요.');
                          }
                        } catch (e) { alert(e.message); } finally { setLoadingMonthly(false); }
                      }} className="p-1 hover:bg-white rounded-lg transition-all"><RefreshCcw className="w-4 h-4 text-slate-500" /></button>
                    </div>
                    <button
                      onClick={async () => {
                        if (!confirm(`${monthlyMonth}월 데이터를 구글 시트에서 새로 불러오시겠습니까? 현재 작성된 데이터는 덮어씌워집니다.`)) return;
                        setLoadingMonthly(true);
                        try {
                          const res = await fetch('http://localhost:3001/api/monthly-schedule/import-google', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ year: monthlyYear, month: monthlyMonth })
                          });
                          const result = await res.json();
                          if (result.success) {
                            setMonthlyData(result.data);
                            alert(result.message);
                          } else throw new Error(result.error);
                        } catch (e) { alert(e.message); } finally { setLoadingMonthly(false); }
                      }}
                      className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold shadow-lg hover:bg-indigo-700 transition-all"
                    >
                      <Download className="w-4 h-4" /> 구글에서 가져오기
                    </button>
                    <button
                      onClick={async () => {
                        try {
                          const res = await fetch('http://localhost:3001/api/monthly-schedule/update', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ year: monthlyYear, month: monthlyMonth, data: monthlyData })
                          });
                          const result = await res.json();
                          if (result.success) alert('저장되었습니다.');
                        } catch (e) { alert(e.message); }
                      }}
                      className="flex items-center gap-2 px-6 py-3 bg-primary-600 text-white rounded-xl font-bold shadow-lg hover:bg-primary-700 transition-all"
                    >
                      <Save className="w-4 h-4" /> 저장하기
                    </button>
                  </div>
                </div>

                <div className="overflow-auto border dark:border-slate-700 rounded-2xl max-h-[75vh]">
                  <table className="text-left border-collapse" style={{ tableLayout: 'fixed', width: 'max-content' }}>
                    <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-900 border-b">
                      <tr>
                        <th className="p-1 border sticky left-0 bg-slate-50 dark:bg-slate-900 z-20 text-center text-[10px] font-black" style={{ width: 44, minWidth: 44 }}>차번</th>
                        <th className="p-1 border sticky bg-slate-50 dark:bg-slate-900 z-20 text-center text-[10px] font-black" style={{ left: 44, width: 56, minWidth: 56 }}>성명</th>
                        {Array.from({ length: new Date(monthlyYear, monthlyMonth, 0).getDate() }, (_, i) => i + 1).map(day => {
                          const dow = new Date(monthlyYear, monthlyMonth - 1, day).getDay();
                          const isWeekend = dow === 0 || dow === 6;
                          return (
                            <th key={day} style={{ width: 24, minWidth: 24 }} className={`p-0 border text-center text-[9px] font-black ${isWeekend ? 'text-red-500 bg-red-50/60' : ''}`}>
                              {day}
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {loadingMonthly ? (
                        <tr><td colSpan={34} className="p-20 text-center">데이터를 불러오는 중입니다...</td></tr>
                      ) : monthlyData.length === 0 ? (
                        <tr><td colSpan={34} className="p-20 text-center">데이터가 없습니다. '구글에서 가져오기'를 진행해 주세요.</td></tr>
                      ) : (() => {
                        const OFF_SET = new Set(['휴', '결', '공가', '교육']);
                        const daysCount = new Date(monthlyYear, monthlyMonth, 0).getDate();
                        const ROUTE_COLORS = {
                          '1004번': 'bg-blue-600', '2000번': 'bg-green-600',
                          '3002번': 'bg-purple-600', '3005번': 'bg-orange-600', '109번': 'bg-rose-600'
                        };

                        // 섹션 분리
                        const sections = [];
                        let cur = null;
                        monthlyData.forEach((row, idx) => {
                          if (!row) return;
                          const fc = (row[0] || '').trim();
                          const isHdr = fc.includes('번') && !fc.match(/^\d+$/) && fc !== '차번';
                          if (isHdr) {
                            if (cur) sections.push(cur);
                            const matched = Object.keys(ROUTE_COLORS).find(r => fc.includes(r));
                            cur = { header: fc, colorClass: ROUTE_COLORS[matched] || 'bg-slate-600', rows: [], startIdx: idx };
                          } else if (cur) {
                            cur.rows.push({ row, idx });
                          }
                        });
                        if (cur) sections.push(cur);

                        // 운행/감차 집계
                        sections.forEach(section => {
                          section.stats = Array.from({ length: 31 }, () => ({ op: 0, off: 0 }));
                          const valid = section.rows.filter(({ row }) => {
                            const sc = (row[1] || '').trim();
                            return sc && sc !== '성명' && !sc.includes('번') && row.length > 2;
                          });
                          let i = 0;
                          while (i < valid.length) {
                            const { row } = valid[i];
                            const carNum = (row[0] || '').trim();
                            const isFirst = carNum !== '' && !isNaN(carNum);
                            const hasPair = isFirst && i + 1 < valid.length && (valid[i + 1].row[0] || '').trim() === '';
                            const pairRow = hasPair ? valid[i + 1].row : null;
                            if (isFirst) {
                              for (let d = 0; d < 31; d++) {
                                const col = d + 2;
                                const am = (row[col] || '').trim();
                                const pm = pairRow ? (pairRow[col] || '').trim() : '';
                                if (OFF_SET.has(am) && (!pairRow || OFF_SET.has(pm))) section.stats[d].off++;
                                else section.stats[d].op++;
                              }
                            }
                            i += (isFirst && hasPair) ? 2 : 1;
                          }
                        });

                        return sections.map((section, sIdx) => {
                          const valid = section.rows.filter(({ row }) => {
                            const sc = (row[1] || '').trim();
                            const fc = (row[0] || '').trim();
                            return sc && sc !== '성명' && !fc.includes('번') && row.length > 2;
                          });
                          return [
                            // 노선 헤더 행
                            <tr key={`hdr-${sIdx}`}>
                              <td colSpan={daysCount + 2} className={`p-1.5 border-y ${section.colorClass} text-white font-black text-xs tracking-widest`} style={{ position: 'sticky', left: 0, zIndex: 10 }}>
                                🚌 {section.header}
                              </td>
                            </tr>,
                            // 기사 행
                            ...valid.map(({ row, idx }) => {
                              const fc = (row[0] || '').trim();
                              const sc = (row[1] || '').trim();
                              return (
                                <tr key={`r-${idx}`} className="hover:bg-slate-50 dark:hover:bg-slate-900/50 group">
                                  <td className="p-0 border font-mono text-center bg-white dark:bg-slate-800 font-bold text-[10px]" style={{ position: 'sticky', left: 0, zIndex: 8, width: 44, minWidth: 44 }}>{fc}</td>
                                  <td className="p-0 border text-center bg-white dark:bg-slate-800 font-black text-[11px]" style={{ position: 'sticky', left: 44, zIndex: 8, width: 56, minWidth: 56 }}>{sc}</td>
                                  {Array.from({ length: daysCount }, (_, d) => {
                                    const colIdx = d + 2;
                                    const val = (row[colIdx] || '').trim();
                                    const isOff = OFF_SET.has(val);
                                    const dow = new Date(monthlyYear, monthlyMonth - 1, d + 1).getDay();
                                    return (
                                      <td key={d} className={`p-0 border ${(dow === 0 || dow === 6) ? 'bg-red-50/30' : ''}`}>
                                        <input
                                          type="text"
                                          value={val}
                                          onChange={e => {
                                            const newData = [...monthlyData];
                                            if (!newData[idx]) return;
                                            newData[idx] = [...newData[idx]];
                                            newData[idx][colIdx] = e.target.value;
                                            setMonthlyData(newData);
                                          }}
                                          style={{ width: 24, minWidth: 24 }}
                                          className={`h-7 text-center text-[11px] font-bold outline-none border-none bg-transparent focus:bg-primary-50
                                            ${isOff ? 'text-red-500' : ['1', '0', '9'].includes(val) ? 'text-blue-600' : ['2', '3', '심'].includes(val) ? 'text-orange-600' : ''}`}
                                        />
                                      </td>
                                    );
                                  })}
                                </tr>
                              );
                            }),
                            // 운행/감차 집계 행
                            <tr key={`stats-${sIdx}`} className="border-b-2 border-slate-300">
                              <td colSpan={2} className="p-0 border text-[9px] font-black text-slate-500 text-center leading-tight bg-slate-100" style={{ position: 'sticky', left: 0, zIndex: 8 }}>
                                <div className="text-blue-700">운행</div>
                                <div className="text-red-600">감차</div>
                              </td>
                              {Array.from({ length: daysCount }, (_, d) => {
                                const dow = new Date(monthlyYear, monthlyMonth - 1, d + 1).getDay();
                                return (
                                  <td key={d} className={`p-0 border text-center leading-tight ${(dow === 0 || dow === 6) ? 'bg-red-50/40' : 'bg-slate-100'}`} style={{ width: 24 }}>
                                    <div className="text-[10px] font-black text-blue-700">{section.stats[d].op || ''}</div>
                                    <div className="text-[10px] font-black text-red-600">{section.stats[d].off || ''}</div>
                                  </td>
                                );
                              })}
                            </tr>
                          ];
                        });
                      })()}
                    </tbody>
                  </table>
                </div>

                <div className="mt-6 flex items-center gap-6 text-[10px] text-slate-400 font-bold uppercase tracking-widest bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl">
                  <span>입력 가이드:</span>
                  <div className="flex items-center gap-1"><span className="w-3 h-3 bg-blue-100 rounded"></span><span>1, 0, 9 = 오전</span></div>
                  <div className="flex items-center gap-1"><span className="w-3 h-3 bg-orange-100 rounded"></span><span>2, 3, 심 = 오후</span></div>
                  <div className="flex items-center gap-1"><span className="w-3 h-3 bg-red-100 rounded"></span><span>휴, 결 = 휴무</span></div>
                </div>
              </div>
            </div>
          ) : activeTab === 'rotation' ? (
            <div className="space-y-6">
              <div className="flex flex-wrap gap-2">
                {ROUTES.map(r => (
                  <button key={r} onClick={() => setSelectedRoute(r)} className={`px-6 py-3 rounded-2xl font-bold text-sm transition-all ${selectedRoute === r ? 'bg-primary-600 text-white shadow-lg' : 'bg-white dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700 hover:border-primary-300'} `}>{r}</button>
                ))}
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-4 gap-8">
                <div className="xl:col-span-3 space-y-6">
                  <div className="premium-card bg-white dark:bg-slate-800/80 shadow-sm p-8">
                    <div className="flex items-center justify-between mb-8">
                      <div><h3 className="text-xl font-bold flex items-center gap-2">{selectedRoute} 순번 조정<span className="text-xs font-normal text-slate-400 px-2 py-0.5 bg-slate-100 rounded">Dnd 지원</span></h3><p className="text-sm text-slate-500 mt-1">드래그하여 기본 순서를 변경하거나 유연한 시프트 메뉴를 사용하세요.</p></div>
                      <div className="flex items-center gap-3 p-2 bg-slate-100 dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-inner">
                        <div className="flex items-center gap-1">
                          <button disabled={loadingRotation} onClick={() => setShiftDirection('up')} className={`p-2 rounded-xl transition-all ${shiftDirection === 'up' ? 'bg-white dark:bg-slate-800 text-primary-600 shadow-sm' : 'text-slate-400'} disabled:opacity-50`} title="위로"><ArrowUp className="w-4 h-4" /></button>
                          <button disabled={loadingRotation} onClick={() => setShiftDirection('down')} className={`p-2 rounded-xl transition-all ${shiftDirection === 'down' ? 'bg-white dark:bg-slate-800 text-primary-600 shadow-sm' : 'text-slate-400'} disabled:opacity-50`} title="아래로"><ArrowDown className="w-4 h-4" /></button>
                        </div>
                        <div className="h-6 w-px bg-slate-300 dark:bg-slate-700 mx-1"></div>
                        <select disabled={loadingRotation} value={shiftAmount} onChange={(e) => setShiftAmount(parseInt(e.target.value))} className="bg-transparent font-black text-sm outline-none px-2 cursor-pointer disabled:opacity-50">
                          {[...Array(11).keys()].map(i => <option key={i} value={i}>{i}칸</option>)}
                        </select>
                        <button disabled={loadingRotation} onClick={() => shiftRotation(shiftDirection === 'down' ? shiftAmount : -shiftAmount)} className="p-2 bg-primary-600 text-white rounded-xl hover:bg-primary-700 transition-all shadow-md active:scale-95 disabled:opacity-50"><RefreshCcw className="w-4 h-4" /></button>
                        <div className="h-6 w-px bg-slate-300 dark:bg-slate-700 mx-1"></div>
                        <button disabled={loadingRotation} onClick={saveRotationSettings} className="flex items-center gap-2 px-6 py-2 bg-green-600 text-white rounded-xl font-bold shadow-lg hover:bg-green-700 active:scale-95 transition-all disabled:opacity-50"><Save className="w-4 h-4" /> 저장</button>
                      </div>
                    </div>

                    <div className="relative">
                      {loadingRotation && (
                        <div className="absolute inset-0 z-10 bg-white/50 dark:bg-slate-800/50 backdrop-blur-sm flex items-center justify-center rounded-2xl">
                          <RefreshCcw className="w-10 h-10 text-primary-600 animate-spin" />
                        </div>
                      )}
                      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          <SortableContext items={rotation.baseRotation.map((car, i) => `${car} -${i} `)} strategy={verticalListSortingStrategy}>
                            {rotation.baseRotation.map((car, index) => (
                              <SortableItem key={`${car} -${index} `} id={`${car} -${index} `} index={index} car={car} />
                            ))}
                          </SortableContext>
                        </div>
                      </DndContext>
                    </div>
                  </div>

                  <div className="premium-card bg-white dark:bg-slate-800 p-8 shadow-sm">
                    <h3 className="text-xl font-bold mb-6">요일별 휴차(휴무) 설정</h3>
                    <div className="space-y-8">
                      {['weekday', 'saturday', 'sunday'].map(type => (
                        <div key={type} className="flex items-center gap-6 p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-dashed">
                          <div className="w-32 font-black text-slate-500 uppercase tracking-widest">{type === 'weekday' ? '평일' : type === 'saturday' ? '토요일' : '일요일/공휴일'}</div>
                          <div className="flex flex-wrap gap-2 flex-1">
                            {Array.from({ length: rotation.baseRotation.length }, (_, i) => i + 1).map(rank => (
                              <button key={rank} onClick={() => toggleOffDayRank(type, rank)} className={`w-12 h-12 rounded-xl font-black transition-all border-2 ${rotation.offDayRules[type]?.includes(rank) ? 'bg-red-500 border-red-500 text-white shadow-lg shadow-red-500/20' : 'bg-white text-slate-400 border-slate-100 hover:border-red-200'} `}>{rank}</button>
                            ))}
                          </div>
                          <div className="text-xs text-slate-400 font-bold">{rotation.offDayRules[type]?.length || 0}대 휴차</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="premium-card bg-white dark:bg-slate-800 p-6 shadow-sm">
                    <h4 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-4">순번 기준 설정</h4>
                    <div className="space-y-6">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-500">배차 기준일 (Reference Date)</label>
                        <input type="date" value={rotation.referenceDate} onChange={e => setRotation({ ...rotation, referenceDate: e.target.value })} className="w-full p-3 bg-slate-50 border rounded-xl font-bold focus:ring-2 ring-primary-500 outline-none" />
                        <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">이 날짜를 기점으로 하루마다 설정된 칸수만큼 순번이 밀립니다.</p>
                      </div>

                      <div className="pt-2 space-y-3">
                        <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">일일 순번 이동 거리</h5>
                        {['weekday', 'saturday', 'sunday'].map(type => (
                          <div key={type} className="flex items-center justify-between group">
                            <label className="text-xs font-bold text-slate-500">{type === 'weekday' ? '평일' : type === 'saturday' ? '토요일' : '일요일/공휴일'}</label>
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                min="0"
                                max="10"
                                value={rotation.shiftRules?.[type] ?? 1}
                                onChange={e => setRotation({
                                  ...rotation,
                                  shiftRules: { ...rotation.shiftRules, [type]: parseInt(e.target.value) || 0 }
                                })}
                                className="w-14 p-2 bg-slate-50 border rounded-lg font-bold text-center focus:ring-2 ring-primary-500 outline-none transition-all"
                              />
                              <span className="text-[10px] text-slate-400 font-bold">칸</span>
                            </div>
                          </div>
                        ))}
                      </div>

                      <hr className="dark:border-slate-700" />
                      <div className="flex items-center gap-2 text-primary-600 bg-primary-50 dark:bg-primary-900/30 p-3 rounded-xl border border-primary-100/50">
                        <AlertCircle className="w-4 h-4" /><span className="text-[10px] font-bold">2000번 등 고정 노선은 순환하지 않습니다.</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : <div className="flex flex-col items-center justify-center py-20 text-slate-400"><AlertCircle className="w-16 h-16 mb-4 opacity-20" /><p>준비 중인 기능입니다.</p></div>
          }
        </div >

        <AnimatePresence>
          {showGenerateModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-slate-900/80 backdrop-blur-md">
              <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white dark:bg-slate-800 rounded-[2.5rem] w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border border-white/20">
                <div className="p-8 border-b dark:border-slate-700 flex items-center justify-between bg-slate-50/50 dark:bg-transparent"><h3 className="text-2xl font-black">지능형 자동 매칭</h3><button onClick={() => setShowGenerateModal(false)} className="p-3 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-2xl transition-all"><X className="w-6 h-6" /></button></div>
                <div className="p-8 flex-1 overflow-y-auto space-y-8">
                  <div className="flex flex-wrap items-end gap-4 p-8 bg-slate-50 dark:bg-slate-900/50 rounded-3xl border border-slate-200 dark:border-slate-700">
                    <div className="space-y-2"><label className="text-xs font-black text-slate-500 uppercase tracking-widest">배차 일자</label><input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="block w-48 p-4 bg-white dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-2xl font-black text-lg shadow-inner" /></div>
                    <div className="space-y-2"><label className="text-xs font-black text-slate-500 uppercase tracking-widest">대상 노선</label><select value={targetRoute} onChange={(e) => setTargetRoute(e.target.value)} className="block w-48 p-4 bg-white dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-2xl font-black text-lg shadow-inner appearance-none"><option value="전체">전체 김해 노선</option>{ROUTES.map(r => <option key={r} value={r}>{r}</option>)}</select></div>
                    <button onClick={handleGeneratePreview} disabled={isGenerating} className="btn-primary py-4 px-10 rounded-2xl text-lg font-black bg-primary-600 hover:bg-primary-700 shadow-[0_8px_30px_rgb(37,99,235,0.4)] disabled:opacity-50 flex items-center gap-2">{isGenerating ? <RefreshCcw className="w-5 h-5 animate-spin" /> : '분석 실행'}</button>
                  </div>
                  {previewData.length > 0 && (
                    <div className="space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="bg-blue-50 dark:bg-blue-900/20 p-6 rounded-3xl border border-blue-100 dark:border-blue-800/50">
                          <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest mb-1">총 배정</p>
                          <p className="text-3xl font-black text-blue-700 dark:text-blue-400">{previewData.length} <span className="text-sm font-bold">건</span></p>
                        </div>
                        <div className="bg-green-50 dark:bg-green-900/20 p-6 rounded-3xl border border-green-100 dark:border-green-800/50">
                          <p className="text-[10px] font-black text-green-500 uppercase tracking-widest mb-1">기사 배정</p>
                          <p className="text-3xl font-black text-green-700 dark:text-green-400">{previewData.filter(d => d.driver !== '배차 전').length} <span className="text-sm font-bold">명</span></p>
                        </div>
                        <div className="bg-red-50 dark:bg-red-900/20 p-6 rounded-3xl border border-red-100 dark:border-red-800/50">
                          <p className="text-[10px] font-black text-red-500 uppercase tracking-widest mb-1">미배정(공석)</p>
                          <p className="text-3xl font-black text-red-700 dark:text-red-400">{previewData.filter(d => d.driver === '배차 전').length} <span className="text-sm font-bold">건</span></p>
                        </div>
                      </div>
                      <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-slate-50 dark:bg-slate-900/80 border-b text-[10px] font-black uppercase tracking-widest text-slate-500"><tr><th className="px-6 py-5">노선</th><th className="px-6 py-5">순번</th><th className="px-6 py-5">차량</th><th className="px-6 py-5">구분</th><th className="px-6 py-5">배정 기사</th><th className="px-6 py-5">상태</th></tr></thead>
                          <tbody>{previewData.map(item => (
                            <tr key={item.id} className="border-b dark:border-slate-700/50 hover:bg-slate-50 dark:hover:bg-slate-900/30 transition-colors">
                              <td className="px-6 py-4 font-black text-slate-400">{item.route}</td>
                              <td className="px-6 py-4"><span className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center font-bold text-[10px]">{item.order}</span></td>
                              <td className="px-6 py-4 font-mono font-bold">{item.car}</td>
                              <td className="px-6 py-4"><span className={`px-3 py-1 rounded-full font-black text-[10px] ${item.type === '오전' ? 'bg-blue-100 text-blue-600' : 'bg-orange-100 text-orange-600'} `}>{item.type}</span></td>
                              <td className="px-6 py-4 font-black">
                                <input
                                  type="text"
                                  value={item.driver}
                                  onChange={(e) => {
                                    const newData = [...previewData];
                                    const idx = newData.findIndex(d => d.id === item.id);
                                    newData[idx].driver = e.target.value;
                                    newData[idx].status = '수동 수정';
                                    setPreviewData(newData);
                                  }}
                                  className="bg-transparent border-b border-transparent hover:border-slate-300 focus:border-primary-500 outline-none w-full"
                                />
                              </td>
                              <td className="px-6 py-4">
                                <span className={`text-[10px] font-bold ${item.status === '공석' ? 'text-red-500' : item.status.includes('자동') ? 'text-blue-500' : 'text-slate-500'} `}>
                                  {item.status}
                                </span>
                              </td>
                            </tr>
                          ))}</tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
                <div className="p-8 border-t flex items-center justify-between bg-slate-50/50">
                  <button onClick={() => setShowGenerateModal(false)} className="px-8 font-black text-slate-400 hover:text-slate-600">닫기</button>
                  <div className="flex gap-3">
                    <button onClick={handlePrint} disabled={previewData.length === 0} className="px-6 py-4 bg-slate-800 text-white rounded-2xl font-black shadow-xl hover:bg-slate-700 active:scale-95 transition-all flex items-center gap-2">
                      인쇄하기
                    </button>
                    <button onClick={handleDownloadExcel} disabled={previewData.length === 0} className="px-6 py-4 bg-green-600 text-white rounded-2xl font-black shadow-xl hover:bg-green-700 active:scale-95 transition-all flex items-center gap-2">
                      <Download className="w-5 h-5" />
                      엑셀
                    </button>
                    <button onClick={handleConfirmDispatch} disabled={previewData.length === 0 || isGenerating} className="px-10 py-4 bg-primary-600 text-white rounded-2xl font-black shadow-xl hover:bg-primary-700 active:scale-95 transition-all flex items-center gap-2">
                      {isGenerating ? <RefreshCcw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      시트에 최종 저장
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
          {showSimulationModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-slate-900/80 backdrop-blur-md">
              <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white dark:bg-slate-800 rounded-[2.5rem] w-[95vw] h-[90vh] overflow-hidden flex flex-col shadow-2xl border border-white/20">
                <div className="p-8 border-b dark:border-slate-700 flex items-center justify-between bg-slate-50/50 dark:bg-transparent">
                  <div>
                    <h3 className="text-2xl font-black">비전속 한 달 근무 시뮬레이션 📊</h3>
                    <p className="text-sm text-slate-500 mt-1">{selectedDate.split('-').slice(0, 2).join('년 ')}월 전체 배차 최적화 결과입니다.</p>
                  </div>
                  <button onClick={() => setShowSimulationModal(false)} className="p-3 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-2xl transition-all"><X className="w-6 h-6" /></button>
                </div>
                <div className="flex-1 overflow-auto p-4">
                  {isSimulating ? (
                    <div className="flex flex-col items-center justify-center h-full gap-4">
                      <RefreshCcw className="w-12 h-12 text-primary-600 animate-spin" />
                      <p className="font-bold text-slate-500">배차 엔진이 수천 개의 조합을 분석 중입니다...</p>
                    </div>
                  ) : !simulationData ? (
                    <div className="flex items-center justify-center h-full text-slate-400 font-bold">데이터가 없습니다.</div>
                  ) : (
                    <div className="min-w-max">
                      <table className="border-collapse w-full text-[10px]">
                        <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-900">
                          <tr>
                            <th className="p-2 border dark:border-slate-700 text-left bg-slate-100 dark:bg-slate-800 sticky left-0 z-20 w-32">승무원 성명</th>
                            {simulationData.dailyResults.map(res => (
                              <th key={res.day} className={`p-2 border dark:border-slate-700 w-8 text-center ${[0, 6].includes(new Date(selectedDate.split('-')[0], selectedDate.split('-')[1] - 1, res.day).getDay()) ? 'text-red-500' : ''}`}>
                                {res.day}
                              </th>
                            ))}
                            <th className="p-2 border dark:border-slate-700 w-16 text-center bg-slate-100 dark:bg-slate-800">합계</th>
                          </tr>
                        </thead>
                        <tbody>
                          {simulationData.drivers.map(driver => (
                            <tr key={driver.name} className="hover:bg-slate-50 dark:hover:bg-slate-900/50">
                              <td className="p-2 border dark:border-slate-700 font-bold sticky left-0 bg-white dark:bg-slate-800 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                                {driver.name}
                              </td>
                              {driver.history.map((status, i) => (
                                <td key={i} className={`p-1 border dark:border-slate-700 text-center font-black ${status === '오전' ? 'bg-blue-50 text-blue-600' : status === '오후' ? 'bg-orange-50 text-orange-600' : 'text-slate-300'}`}>
                                  {status === '오전' ? 'A' : status === '오후' ? 'P' : '-'}
                                </td>
                              ))}
                              <td className="p-2 border dark:border-slate-700 text-center font-bold bg-slate-50 dark:bg-slate-900">
                                {driver.totalWorkDaysInMonth}일
                              </td>
                            </tr>
                          ))}
                          <tr className="bg-slate-50 dark:bg-slate-900 font-black">
                            <td className="p-2 border dark:border-slate-700 sticky left-0 bg-slate-100 dark:bg-slate-800">남는 인원</td>
                            {simulationData.dailyResults.map(res => (
                              <td key={res.day} className={`p-2 border dark:border-slate-700 text-center ${res.remaining < 0 ? 'bg-red-100 text-red-600' : 'text-primary-600'}`}>
                                {res.remaining}
                              </td>
                            ))}
                            <td className="p-2 border dark:border-slate-700 text-center">-</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
                <div className="p-8 border-t bg-slate-50/50 dark:bg-slate-900/50 flex justify-between items-center text-xs text-slate-500">
                  <div className="flex gap-4">
                    <div className="flex items-center gap-1"><div className="w-3 h-3 bg-blue-100 border border-blue-200 rounded"></div> <span>오전 배정(A)</span></div>
                    <div className="flex items-center gap-1"><div className="w-3 h-3 bg-orange-100 border border-orange-200 rounded"></div> <span>오후 배정(P)</span></div>
                    <div className="flex items-center gap-1 text-red-500 font-bold"><span>※ 남는 인원이 음수(-)일 경우 인력 부족을 의미합니다.</span></div>
                  </div>
                  <button onClick={() => setShowSimulationModal(false)} className="px-8 py-3 bg-slate-800 text-white rounded-xl font-bold shadow-lg hover:bg-slate-700 transition-all">확인 완료</button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </main >
    </div >
  )
}

function SortableItem({ id, car, index }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });
  const style = { transform: CSS.Transform.toString(transform), transition };
  return (
    <div ref={setNodeRef} style={style} className="group p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-700 flex items-center gap-4 shadow-sm hover:shadow-md transition-all active:scale-95">
      <button {...attributes} {...listeners} className="cursor-grab text-slate-300 group-hover:text-primary-400 transition-colors"><GripVertical className="w-5 h-5" /></button>
      <span className="text-xs font-black text-primary-600 bg-primary-50 w-8 h-8 rounded-lg flex items-center justify-center">{index + 1}</span>
      <span className="font-black text-lg text-slate-700 dark:text-slate-200">{car}<small className="ml-1 text-slate-400 font-bold">호</small></span>
    </div>
  );
}

function SidebarItem({ icon: Icon, label, active, onClick }) {
  return (
    <button onClick={onClick} className={`w-full flex items-center gap-3 px-6 py-4 rounded-2xl transition-all ${active ? 'bg-primary-600 text-white shadow-lg shadow-primary-500/20' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'} `}>
      <Icon className="w-5 h-5" />
      <span className="font-bold text-sm">{label}</span>
      {active && <motion.div layoutId="activePill" className="ml-auto w-1.5 h-1.5 rounded-full bg-white" />}
    </button>
  )
}

export default App
