import { useState, useEffect } from 'react';
import { Mic, Plus, TrendingUp, Wallet, AlertTriangle, X, Settings, ChevronRight } from 'lucide-react';
import { useSpeechRecognition } from './hooks/useSpeechRecognition';
import { Expense, Budget, Category, CATEGORY_CONFIG } from './types';
import {
    parseVoiceInput,
    loadExpenses,
    saveExpenses,
    loadBudget,
    saveBudget,
    calculateTotal,
    getCategoryTotals,
    generateId,
    formatCurrency,
    formatTime
} from './utils';
import {
    UtensilsCrossed,
    Car,
    ShoppingBag,
    Gamepad2,
    Home,
    MoreHorizontal
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, ResponsiveContainer, Tooltip } from 'recharts';

const CategoryIcon = ({ category, className }: { category: Category; className?: string }) => {
    const icons = {
        '餐饮': UtensilsCrossed,
        '交通': Car,
        '购物': ShoppingBag,
        '娱乐': Gamepad2,
        '日用': Home,
        '其他': MoreHorizontal,
    };
    const Icon = icons[category];
    return <Icon className={className} size={18} />;
};

function App() {
    const [expenses, setExpenses] = useState<Expense[]>([]);
    const [budget, setBudget] = useState<Budget>({ daily: 100, weekly: 700, monthly: 3000 });
    const [showBudgetModal, setShowBudgetModal] = useState(false);
    const [activeTab, setActiveTab] = useState<'day' | 'week' | 'month'>('day');
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'warning' | 'error' } | null>(null);
    const [manualInput, setManualInput] = useState('');
    const [showManualInput, setShowManualInput] = useState(false);

    const { isListening, transcript, isSupported, startListening, stopListening, resetTranscript } = useSpeechRecognition();

    // 加载数据
    useEffect(() => {
        setExpenses(loadExpenses());
        setBudget(loadBudget());
    }, []);

    // 处理语音输入
    useEffect(() => {
        if (transcript && !isListening) {
            handleAddExpense(transcript);
            resetTranscript();
        }
    }, [transcript, isListening, resetTranscript]);

    const showToast = (message: string, type: 'success' | 'warning' | 'error') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3000);
    };

    const handleAddExpense = (text: string) => {
        const parsed = parseVoiceInput(text);
        if (!parsed) {
            showToast('无法识别，请说"咖啡5块"这样的格式', 'error');
            return;
        }

        const newExpense: Expense = {
            id: generateId(),
            amount: parsed.amount,
            category: parsed.category,
            description: parsed.description,
            timestamp: new Date(),
        };

        const updatedExpenses = [newExpense, ...expenses];
        setExpenses(updatedExpenses);
        saveExpenses(updatedExpenses);

        showToast(`已记录 ${parsed.description} ${formatCurrency(parsed.amount)}`, 'success');

        // 检查预算
        const dailyTotal = calculateTotal(updatedExpenses, 'day');
        if (dailyTotal > budget.daily * 0.8) {
            setTimeout(() => {
                showToast(`今日支出已达 ${Math.round(dailyTotal / budget.daily * 100)}%`, 'warning');
            }, 1500);
        }
    };

    const handleManualSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (manualInput.trim()) {
            handleAddExpense(manualInput);
            setManualInput('');
            setShowManualInput(false);
        }
    };

    const handleDeleteExpense = (id: string) => {
        const updatedExpenses = expenses.filter(e => e.id !== id);
        setExpenses(updatedExpenses);
        saveExpenses(updatedExpenses);
        showToast('已删除', 'success');
    };

    const handleSaveBudget = (newBudget: Budget) => {
        setBudget(newBudget);
        saveBudget(newBudget);
        setShowBudgetModal(false);
        showToast('预算已更新', 'success');
    };

    // 计算统计数据
    const dayTotal = calculateTotal(expenses, 'day');
    const weekTotal = calculateTotal(expenses, 'week');
    const monthTotal = calculateTotal(expenses, 'month');
    const categoryTotals = getCategoryTotals(expenses, activeTab);

    const currentTotal = activeTab === 'day' ? dayTotal : activeTab === 'week' ? weekTotal : monthTotal;
    const currentBudget = activeTab === 'day' ? budget.daily : activeTab === 'week' ? budget.weekly : budget.monthly;
    const budgetPercent = Math.min((currentTotal / currentBudget) * 100, 100);
    const isOverBudget = currentTotal > currentBudget;
    const isNearBudget = budgetPercent >= 80;

    // 准备图表数据
    const getLast7DaysData = () => {
        const data = [];
        for (let i = 6; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            date.setHours(0, 0, 0, 0);
            const nextDate = new Date(date);
            nextDate.setDate(nextDate.getDate() + 1);

            const dayTotal = expenses
                .filter(e => {
                    const expDate = new Date(e.timestamp);
                    return expDate >= date && expDate < nextDate;
                })
                .reduce((sum, e) => sum + e.amount, 0);

            data.push({
                name: `${date.getMonth() + 1}/${date.getDate()}`,
                amount: dayTotal,
            });
        }
        return data;
    };

    const chartData = getLast7DaysData();
    const todayExpenses = expenses.filter(e => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return new Date(e.timestamp) >= today;
    });

    return (
        <div className="min-h-screen pb-32">
            {/* Toast */}
            {toast && (
                <div className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 animate-slide-up
          px-4 py-3 rounded-xl shadow-lg flex items-center gap-2
          ${toast.type === 'success' ? 'bg-success text-success-foreground' : ''}
          ${toast.type === 'warning' ? 'bg-warning text-warning-foreground' : ''}
          ${toast.type === 'error' ? 'bg-destructive text-destructive-foreground' : ''}
        `}>
                    {toast.type === 'warning' && <AlertTriangle size={18} />}
                    <span className="font-medium">{toast.message}</span>
                </div>
            )}

            {/* Header */}
            <header className="p-6 pb-4">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-2xl font-bold text-gradient">语音记账</h1>
                        <p className="text-muted-foreground text-sm">轻松追踪每一笔支出</p>
                    </div>
                    <button
                        onClick={() => setShowBudgetModal(true)}
                        className="p-3 glass-card-hover"
                    >
                        <Settings size={20} className="text-muted-foreground" />
                    </button>
                </div>
            </header>

            {/* Main Stats Card */}
            <section className="px-6 mb-6">
                <div className="glass-card p-6">
                    {/* Tab Switcher */}
                    <div className="flex gap-2 mb-6">
                        {(['day', 'week', 'month'] as const).map(tab => (
                            <button
                                key={tab}
                                onClick={() => setActiveTab(tab)}
                                className={`flex-1 py-2 px-4 rounded-xl text-sm font-medium transition-all
                  ${activeTab === tab
                                        ? 'bg-primary text-primary-foreground'
                                        : 'bg-muted/50 text-muted-foreground hover:bg-muted'
                                    }`}
                            >
                                {tab === 'day' ? '今日' : tab === 'week' ? '本周' : '本月'}
                            </button>
                        ))}
                    </div>

                    {/* Total */}
                    <div className="text-center mb-6">
                        <p className="text-muted-foreground text-sm mb-1">
                            {activeTab === 'day' ? '今日支出' : activeTab === 'week' ? '本周支出' : '本月支出'}
                        </p>
                        <p className={`stat-value ${isOverBudget ? 'text-destructive' : isNearBudget ? 'text-warning' : 'text-gradient'}`}>
                            {formatCurrency(currentTotal)}
                        </p>
                        <p className="text-muted-foreground text-xs mt-1">
                            预算 {formatCurrency(currentBudget)}
                        </p>
                    </div>

                    {/* Budget Progress */}
                    <div className="mb-6">
                        <div className="flex justify-between text-xs text-muted-foreground mb-2">
                            <span>预算使用</span>
                            <span>{budgetPercent.toFixed(0)}%</span>
                        </div>
                        <div className="progress-bar">
                            <div
                                className={`progress-fill ${isOverBudget ? 'bg-destructive' :
                                        isNearBudget ? 'bg-warning' :
                                            'bg-gradient-to-r from-primary to-primary-glow'
                                    }`}
                                style={{ width: `${budgetPercent}%` }}
                            />
                        </div>
                        {isNearBudget && !isOverBudget && (
                            <p className="text-warning text-xs mt-2 flex items-center gap-1">
                                <AlertTriangle size={12} />
                                接近预算上限
                            </p>
                        )}
                        {isOverBudget && (
                            <p className="text-destructive text-xs mt-2 flex items-center gap-1">
                                <AlertTriangle size={12} />
                                已超出预算！
                            </p>
                        )}
                    </div>

                    {/* Category Breakdown */}
                    <div className="grid grid-cols-3 gap-3">
                        {(Object.entries(categoryTotals) as [Category, number][])
                            .filter(([_, total]) => total > 0)
                            .sort((a, b) => b[1] - a[1])
                            .slice(0, 3)
                            .map(([cat, total]) => (
                                <div key={cat} className="bg-muted/30 rounded-xl p-3 text-center">
                                    <div className={`inline-flex p-2 rounded-lg mb-1 ${CATEGORY_CONFIG[cat].color} bg-current/10`}>
                                        <CategoryIcon category={cat} className={CATEGORY_CONFIG[cat].color} />
                                    </div>
                                    <p className="text-xs text-muted-foreground">{cat}</p>
                                    <p className="text-sm font-semibold">{formatCurrency(total)}</p>
                                </div>
                            ))}
                    </div>
                </div>
            </section>

            {/* Chart */}
            <section className="px-6 mb-6">
                <div className="glass-card p-4">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="font-semibold flex items-center gap-2">
                            <TrendingUp size={18} className="text-primary" />
                            近7天趋势
                        </h2>
                    </div>
                    <div className="h-32">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={chartData}>
                                <defs>
                                    <linearGradient id="colorAmount" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="hsl(166, 76%, 47%)" stopOpacity={0.4} />
                                        <stop offset="95%" stopColor="hsl(166, 76%, 47%)" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <XAxis
                                    dataKey="name"
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fontSize: 10, fill: 'hsl(215, 20%, 65%)' }}
                                />
                                <YAxis hide />
                                <Tooltip
                                    contentStyle={{
                                        backgroundColor: 'hsl(217, 33%, 17%)',
                                        border: '1px solid hsl(217, 33%, 25%)',
                                        borderRadius: '8px',
                                        fontSize: '12px',
                                    }}
                                    formatter={(value: number) => [formatCurrency(value), '支出']}
                                />
                                <Area
                                    type="monotone"
                                    dataKey="amount"
                                    stroke="hsl(166, 76%, 47%)"
                                    strokeWidth={2}
                                    fillOpacity={1}
                                    fill="url(#colorAmount)"
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </section>

            {/* Recent Expenses */}
            <section className="px-6 mb-6">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="font-semibold flex items-center gap-2">
                        <Wallet size={18} className="text-primary" />
                        今日记录
                    </h2>
                    <span className="text-xs text-muted-foreground">
                        {todayExpenses.length} 笔
                    </span>
                </div>

                <div className="space-y-3">
                    {todayExpenses.length === 0 ? (
                        <div className="glass-card p-8 text-center">
                            <p className="text-muted-foreground">今日暂无记录</p>
                            <p className="text-xs text-muted-foreground mt-1">点击下方按钮开始记账</p>
                        </div>
                    ) : (
                        todayExpenses.slice(0, 5).map(expense => (
                            <div key={expense.id} className="glass-card-hover p-4 flex items-center gap-4 animate-fade-in">
                                <div className={`p-2.5 rounded-xl ${CATEGORY_CONFIG[expense.category].color} bg-current/10`}>
                                    <CategoryIcon category={expense.category} className={CATEGORY_CONFIG[expense.category].color} />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="font-medium truncate">{expense.description}</p>
                                    <p className="text-xs text-muted-foreground flex items-center gap-2">
                                        <span className="category-tag py-0.5 px-2 text-xs">{expense.category}</span>
                                        <span>{formatTime(expense.timestamp)}</span>
                                    </p>
                                </div>
                                <div className="text-right">
                                    <p className="font-semibold text-lg">{formatCurrency(expense.amount)}</p>
                                </div>
                                <button
                                    onClick={() => handleDeleteExpense(expense.id)}
                                    className="p-1.5 text-muted-foreground hover:text-destructive transition-colors"
                                >
                                    <X size={16} />
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </section>

            {/* Voice Button */}
            <div className="fixed bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-background via-background to-transparent">
                <div className="flex items-center justify-center gap-4">
                    {/* Manual Input Toggle */}
                    <button
                        onClick={() => setShowManualInput(!showManualInput)}
                        className="p-4 glass-card-hover"
                    >
                        <Plus size={24} className="text-muted-foreground" />
                    </button>

                    {/* Voice Button */}
                    <button
                        onClick={isListening ? stopListening : startListening}
                        disabled={!isSupported}
                        className={`voice-btn ${isListening ? 'recording' : ''}`}
                    >
                        {isListening && (
                            <>
                                <span className="voice-btn-ring" />
                                <span className="voice-btn-ring" style={{ animationDelay: '0.5s' }} />
                            </>
                        )}
                        <Mic size={36} className="text-primary-foreground relative z-10" />
                    </button>

                    {/* Placeholder for symmetry */}
                    <div className="w-14" />
                </div>

                {/* Manual Input */}
                {showManualInput && (
                    <form onSubmit={handleManualSubmit} className="mt-4 animate-slide-up">
                        <div className="glass-card p-2 flex gap-2">
                            <input
                                type="text"
                                value={manualInput}
                                onChange={e => setManualInput(e.target.value)}
                                placeholder="输入如：咖啡5块"
                                className="flex-1 bg-transparent px-4 py-3 outline-none text-foreground placeholder:text-muted-foreground"
                                autoFocus
                            />
                            <button
                                type="submit"
                                className="px-6 py-3 bg-primary text-primary-foreground rounded-xl font-medium
                  hover:bg-primary/90 transition-colors"
                            >
                                添加
                            </button>
                        </div>
                    </form>
                )}

                {/* Listening indicator */}
                {isListening && (
                    <p className="text-center text-primary mt-4 animate-pulse">正在聆听...</p>
                )}

                {!isSupported && (
                    <p className="text-center text-muted-foreground text-sm mt-4">
                        您的浏览器不支持语音识别，请使用手动输入
                    </p>
                )}
            </div>

            {/* Budget Modal */}
            {showBudgetModal && (
                <BudgetModal
                    budget={budget}
                    onSave={handleSaveBudget}
                    onClose={() => setShowBudgetModal(false)}
                />
            )}
        </div>
    );
}

function BudgetModal({
    budget,
    onSave,
    onClose
}: {
    budget: Budget;
    onSave: (budget: Budget) => void;
    onClose: () => void;
}) {
    const [daily, setDaily] = useState(budget.daily.toString());
    const [weekly, setWeekly] = useState(budget.weekly.toString());
    const [monthly, setMonthly] = useState(budget.monthly.toString());

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onSave({
            daily: parseFloat(daily) || 100,
            weekly: parseFloat(weekly) || 700,
            monthly: parseFloat(monthly) || 3000,
        });
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-background/80 backdrop-blur-sm">
            <div className="glass-card w-full max-w-sm p-6 animate-slide-up">
                <div className="flex items-center justify-between mb-6">
                    <h2 className="text-xl font-bold">预算设置</h2>
                    <button onClick={onClose} className="p-2 text-muted-foreground hover:text-foreground">
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="text-sm text-muted-foreground mb-1 block">每日预算</label>
                        <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground">¥</span>
                            <input
                                type="number"
                                value={daily}
                                onChange={e => setDaily(e.target.value)}
                                className="w-full bg-muted/50 rounded-xl px-8 py-3 outline-none focus:ring-2 ring-primary/50"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="text-sm text-muted-foreground mb-1 block">每周预算</label>
                        <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground">¥</span>
                            <input
                                type="number"
                                value={weekly}
                                onChange={e => setWeekly(e.target.value)}
                                className="w-full bg-muted/50 rounded-xl px-8 py-3 outline-none focus:ring-2 ring-primary/50"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="text-sm text-muted-foreground mb-1 block">每月预算</label>
                        <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground">¥</span>
                            <input
                                type="number"
                                value={monthly}
                                onChange={e => setMonthly(e.target.value)}
                                className="w-full bg-muted/50 rounded-xl px-8 py-3 outline-none focus:ring-2 ring-primary/50"
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        className="w-full py-3 bg-primary text-primary-foreground rounded-xl font-medium
              hover:bg-primary/90 transition-colors flex items-center justify-center gap-2"
                    >
                        保存设置
                        <ChevronRight size={18} />
                    </button>
                </form>
            </div>
        </div>
    );
}

export default App;
