import { Expense, Budget, Category, CATEGORY_KEYWORDS } from './types';

const STORAGE_KEY = 'voice_bill_expenses';
const BUDGET_KEY = 'voice_bill_budget';

// 解析语音输入
export function parseVoiceInput(text: string): { amount: number; category: Category; description: string } | null {
    // 移除空格并转小写
    const cleanText = text.trim().toLowerCase();

    // 匹配金额 - 支持多种格式
    const amountPatterns = [
        /(\d+(?:\.\d+)?)\s*(?:块钱?|元|¥|块)/,
        /(?:块钱?|元|¥|块)\s*(\d+(?:\.\d+)?)/,
        /(\d+(?:\.\d+)?)/,
    ];

    let amount = 0;
    for (const pattern of amountPatterns) {
        const match = cleanText.match(pattern);
        if (match) {
            amount = parseFloat(match[1]);
            break;
        }
    }

    if (amount <= 0) return null;

    // 自动分类
    let category: Category = '其他';
    for (const [keyword, cat] of Object.entries(CATEGORY_KEYWORDS)) {
        if (cleanText.includes(keyword.toLowerCase())) {
            category = cat;
            break;
        }
    }

    // 提取描述（移除金额相关词汇）
    let description = text
        .replace(/\d+(?:\.\d+)?\s*(?:块钱?|元|¥|块)/g, '')
        .replace(/(?:块钱?|元|¥|块)\s*\d+(?:\.\d+)?/g, '')
        .trim() || category;

    return { amount, category, description };
}

// 存储相关
export function loadExpenses(): Expense[] {
    try {
        const data = localStorage.getItem(STORAGE_KEY);
        if (!data) return [];
        const expenses = JSON.parse(data);
        return expenses.map((e: Expense) => ({
            ...e,
            timestamp: new Date(e.timestamp),
        }));
    } catch {
        return [];
    }
}

export function saveExpenses(expenses: Expense[]): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
}

export function loadBudget(): Budget {
    try {
        const data = localStorage.getItem(BUDGET_KEY);
        if (!data) return { daily: 100, weekly: 700, monthly: 3000 };
        return JSON.parse(data);
    } catch {
        return { daily: 100, weekly: 700, monthly: 3000 };
    }
}

export function saveBudget(budget: Budget): void {
    localStorage.setItem(BUDGET_KEY, JSON.stringify(budget));
}

// 统计计算
export function getDateRange(type: 'day' | 'week' | 'month'): { start: Date; end: Date } {
    const now = new Date();
    const start = new Date(now);
    const end = new Date(now);

    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);

    if (type === 'week') {
        const day = start.getDay();
        const diff = start.getDate() - day + (day === 0 ? -6 : 1);
        start.setDate(diff);
    } else if (type === 'month') {
        start.setDate(1);
    }

    return { start, end };
}

export function calculateTotal(expenses: Expense[], type: 'day' | 'week' | 'month'): number {
    const { start, end } = getDateRange(type);
    return expenses
        .filter(e => {
            const date = new Date(e.timestamp);
            return date >= start && date <= end;
        })
        .reduce((sum, e) => sum + e.amount, 0);
}

export function getCategoryTotals(expenses: Expense[], type: 'day' | 'week' | 'month'): Record<Category, number> {
    const { start, end } = getDateRange(type);
    const totals: Record<Category, number> = {
        '餐饮': 0,
        '交通': 0,
        '购物': 0,
        '娱乐': 0,
        '日用': 0,
        '其他': 0,
    };

    expenses
        .filter(e => {
            const date = new Date(e.timestamp);
            return date >= start && date <= end;
        })
        .forEach(e => {
            totals[e.category] += e.amount;
        });

    return totals;
}

export function generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

export function formatCurrency(amount: number): string {
    return `¥${amount.toFixed(2)}`;
}

export function formatTime(date: Date): string {
    const now = new Date();
    const diff = now.getTime() - date.getTime();

    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;

    return `${date.getMonth() + 1}/${date.getDate()}`;
}
