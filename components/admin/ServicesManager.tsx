import React, { useState, useContext } from 'react';
import { AppContext } from '../../App';
import { appData } from '../../constants';
import { Service, ServiceType } from '../../types';
import { createService, updateService, deleteService } from '../../api/servicesApi';

const UNIT_OPTIONS: { value: ServiceType; label: string; suffix: string }[] = [
    { value: 'fixed', label: 'ثابت (بالقطعة / الطقم)', suffix: 'ج' },
    { value: 'meter', label: 'بالمتر المربع', suffix: 'ج/م²' },
    { value: 'hour', label: 'بالساعة', suffix: 'ج/ساعة' },
    { value: 'session', label: 'بالجلسة / الكشف', suffix: 'ج/جلسة' },
    { value: 'consultation', label: 'حسب المعاينة', suffix: 'معاينة' },
];

const emptyNewService = (): Partial<Service> => ({
    name_ar: '',
    price: 250,
    type: 'fixed',
    category: appData.categories?.[0]?.id || 'home_cleaning',
    description_ar: '',
    icon: 'fas fa-concierge-bell',
    includes: [],
    minimum_charge: 0,
    notes: '',
});

const ServicesManager: React.FC = () => {
    const appContext = useContext(AppContext);
    void appContext?.settingsVersion;
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editForm, setEditForm] = useState<Partial<Service>>({});
    const [isSaving, setIsSaving] = useState(false);

    const [showAddForm, setShowAddForm] = useState(false);
    const [newForm, setNewForm] = useState<Partial<Service>>(emptyNewService());
    const [customCategory, setCustomCategory] = useState('');

    const availableCategories = appData.categories && appData.categories.length > 0
        ? appData.categories
        : [
            { id: 'home_cleaning', name: 'تنظيف منازل وشركات' },
            { id: 'furniture', name: 'تنظيف مفروشات' },
            { id: 'carpets_curtains', name: 'سجاد وموكيت' },
            { id: 'finishing', name: 'تشطيبات ودهان' },
          ];

    const getCategoryName = (catId: string) => {
        return availableCategories.find(c => c.id === catId)?.name || catId || 'أخرى';
    };

    const getUnitSuffix = (type: ServiceType) => {
        return UNIT_OPTIONS.find(u => u.value === type)?.suffix || 'ج';
    };

    const handleEditClick = (service: Service) => {
        setEditingId(service.id);
        setEditForm({ ...service });
    };

    const handleCancel = () => {
        setEditingId(null);
        setEditForm({});
    };

    const handleSave = async () => {
        if (!editingId) return;
        setIsSaving(true);
        try {
            await updateService(editingId, editForm);
            await appContext?.refreshServices();
            appContext?.showMessage('تم تحديث الخدمة بنجاح ✅', 'success');
            setEditingId(null);
            setEditForm({});
        } catch {
            appContext?.showMessage('فشل تحديث الخدمة ❌', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newForm.name_ar?.trim()) {
            appContext?.showMessage('يرجى إدخال اسم الخدمة', 'error');
            return;
        }
        setIsSaving(true);
        try {
            const finalCategory = newForm.category === '__custom__'
                ? (customCategory.trim() || 'خدمات عامة')
                : (newForm.category || 'home_cleaning');

            const newServiceObj: Service = {
                id: `srv_${Date.now().toString(36)}`,
                name_ar: newForm.name_ar.trim(),
                price: newForm.type === 'consultation' ? 0 : Number(newForm.price || 0),
                type: (newForm.type || 'fixed') as ServiceType,
                category: finalCategory,
                description_ar: newForm.description_ar?.trim() || 'خدمة احترافية معتمدة مع ضمان الجودة',
                icon: newForm.icon?.trim() || 'fas fa-concierge-bell',
                includes: newForm.notes ? [newForm.notes.trim()] : ['فريق متخصص', 'ضمان الجودة'],
                minimum_charge: Number(newForm.minimum_charge || 0),
                notes: newForm.notes?.trim() || '',
            };
            await createService(newServiceObj);
            await appContext?.refreshServices();
            appContext?.showMessage('تمت إضافة الخدمة الجديدة بنجاح 🎉', 'success');
            setNewForm(emptyNewService());
            setCustomCategory('');
            setShowAddForm(false);
        } catch {
            appContext?.showMessage('فشل إضافة الخدمة ❌', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async (service: Service) => {
        if (!window.confirm(`هل أنت متأكد من حذف الخدمة "${service.name_ar}"؟`)) return;
        setIsSaving(true);
        try {
            await deleteService(service.id);
            await appContext?.refreshServices();
            appContext?.showMessage('تم حذف الخدمة بنجاح 🗑️', 'info');
        } catch {
            appContext?.showMessage('فشل حذف الخدمة ❌', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const handleChange = (field: keyof Service, value: any) => {
        setEditForm(prev => ({ ...prev, [field]: value }));
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div>
                    <h3 className="text-xl font-bold text-[#13343B]">إدارة الخدمات والأسعار والأقسام</h3>
                    <p className="text-xs text-[#626C71] mt-1">أضف خدمات جديدة أو عدّل الأسعار ووحدات الحساب (متر، ساعة، جلسة، قطعة، معاينة)</p>
                </div>
                <button
                    onClick={() => setShowAddForm(prev => !prev)}
                    className="px-4 py-2.5 rounded-xl bg-[#21808D] text-white font-bold text-sm hover:bg-[#1D7480] transition-colors shadow-sm flex items-center gap-2"
                >
                    <i className={`fas ${showAddForm ? 'fa-times' : 'fa-plus'}`}></i>
                    <span>{showAddForm ? 'إغلاق نموذج الإضافة' : 'إضافة خدمة جديدة'}</span>
                </button>
            </div>

            {showAddForm && (
                <form onSubmit={handleCreate} className="bg-white p-5 rounded-2xl border-2 border-[#21808D]/30 shadow-md space-y-4">
                    <h4 className="font-bold text-base text-[#21808D]">➕ إضافة خدمة جديدة</h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                            <label className="block text-xs font-bold text-gray-600 mb-1">اسم الخدمة *</label>
                            <input
                                type="text"
                                value={newForm.name_ar || ''}
                                onChange={e => setNewForm(p => ({ ...p, name_ar: e.target.value }))}
                                placeholder="مثال: تنظيف تكييفات / جلسة كشف / صيانة"
                                className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm focus:border-[#21808D] outline-none"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-600 mb-1">القسم *</label>
                            <select
                                value={newForm.category || 'home_cleaning'}
                                onChange={e => setNewForm(p => ({ ...p, category: e.target.value }))}
                                className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm focus:border-[#21808D] outline-none bg-white"
                            >
                                {availableCategories.map(cat => (
                                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                                ))}
                                <option value="__custom__">+ قسم مخصص جديد...</option>
                            </select>
                        </div>
                        {newForm.category === '__custom__' && (
                            <div>
                                <label className="block text-xs font-bold text-gray-600 mb-1">اسم القسم الجديد *</label>
                                <input
                                    type="text"
                                    value={customCategory}
                                    onChange={e => setCustomCategory(e.target.value)}
                                    placeholder="اكتب اسم القسم"
                                    className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm focus:border-[#21808D] outline-none"
                                />
                            </div>
                        )}
                        <div>
                            <label className="block text-xs font-bold text-gray-600 mb-1">وحدة الحساب</label>
                            <select
                                value={newForm.type || 'fixed'}
                                onChange={e => setNewForm(p => ({ ...p, type: e.target.value as ServiceType }))}
                                className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm focus:border-[#21808D] outline-none bg-white"
                            >
                                {UNIT_OPTIONS.map(u => (
                                    <option key={u.value} value={u.value}>{u.label}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-600 mb-1">السعر (جنيه)</label>
                            <input
                                type="number"
                                value={newForm.price ?? 0}
                                onChange={e => setNewForm(p => ({ ...p, price: Number(e.target.value) }))}
                                disabled={newForm.type === 'consultation'}
                                className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm focus:border-[#21808D] outline-none disabled:bg-gray-100"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-600 mb-1">أيقونة FontAwesome (اختياري)</label>
                            <input
                                type="text"
                                value={newForm.icon || ''}
                                onChange={e => setNewForm(p => ({ ...p, icon: e.target.value }))}
                                placeholder="fas fa-concierge-bell"
                                className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm font-mono focus:border-[#21808D] outline-none"
                            />
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-gray-600 mb-1">وصف الخدمة</label>
                        <textarea
                            value={newForm.description_ar || ''}
                            onChange={e => setNewForm(p => ({ ...p, description_ar: e.target.value }))}
                            rows={2}
                            placeholder="تفاصيل الخدمة وما تشمله..."
                            className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm focus:border-[#21808D] outline-none"
                        />
                    </div>
                    <div className="flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setShowAddForm(false)}
                            className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 font-bold text-sm"
                        >
                            إلغاء
                        </button>
                        <button
                            type="submit"
                            disabled={isSaving}
                            className="px-6 py-2 rounded-xl bg-[#21808D] text-white font-bold text-sm hover:bg-[#1D7480] disabled:opacity-50"
                        >
                            {isSaving ? 'جاري الإضافة...' : 'حفظ وإضافة الخدمة'}
                        </button>
                    </div>
                </form>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {appContext?.services.map(service => (
                    <div key={service.id} className={`bg-white p-4 rounded-xl border shadow-sm transition-all ${editingId === service.id ? 'border-[#21808D] ring-2 ring-[#21808D]/20' : 'border-gray-200'}`}>
                        {editingId === service.id ? (
                            <div className="space-y-3">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 mb-1">اسم الخدمة</label>
                                    <input
                                        type="text"
                                        value={editForm.name_ar || ''}
                                        onChange={e => handleChange('name_ar', e.target.value)}
                                        className="w-full border rounded-lg px-2 py-1.5 text-sm"
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 mb-1">السعر (جنيه)</label>
                                        <input
                                            type="number"
                                            value={editForm.price ?? 0}
                                            onChange={e => handleChange('price', Number(e.target.value))}
                                            className="w-full border rounded-lg px-2 py-1.5 text-sm"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 mb-1">الوحدة</label>
                                        <select
                                            value={editForm.type || 'fixed'}
                                            onChange={e => handleChange('type', e.target.value as ServiceType)}
                                            className="w-full border rounded-lg px-2 py-1.5 text-sm bg-white"
                                        >
                                            {UNIT_OPTIONS.map(u => (
                                                <option key={u.value} value={u.value}>{u.label}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 mb-1">القسم</label>
                                    <select
                                        value={editForm.category || ''}
                                        onChange={e => handleChange('category', e.target.value)}
                                        className="w-full border rounded-lg px-2 py-1.5 text-sm bg-white"
                                    >
                                        {availableCategories.map(cat => (
                                            <option key={cat.id} value={cat.id}>{cat.name}</option>
                                        ))}
                                        {!availableCategories.some(c => c.id === editForm.category) && editForm.category && (
                                            <option value={editForm.category}>{editForm.category}</option>
                                        )}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 mb-1">الوصف</label>
                                    <textarea
                                        value={editForm.description_ar || ''}
                                        onChange={e => handleChange('description_ar', e.target.value)}
                                        rows={2}
                                        className="w-full border rounded-lg px-2 py-1.5 text-sm"
                                    />
                                </div>
                                <div className="flex gap-2 pt-2">
                                    <button
                                        onClick={handleSave}
                                        disabled={isSaving}
                                        className="flex-1 bg-[#21808D] text-white py-1.5 rounded-lg text-sm font-bold hover:bg-[#1D7480] disabled:opacity-50"
                                    >
                                        {isSaving ? 'جاري الحفظ...' : 'حفظ'}
                                    </button>
                                    <button
                                        onClick={handleCancel}
                                        disabled={isSaving}
                                        className="flex-1 bg-gray-100 text-gray-600 py-1.5 rounded-lg text-sm font-bold hover:bg-gray-200"
                                    >
                                        إلغاء
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <>
                                <div className="flex justify-between items-start mb-2">
                                    <div className="flex items-center gap-2">
                                        <i className={`${service.icon || 'fas fa-concierge-bell'} text-[#21808D] text-xl`}></i>
                                        <h4 className="font-bold text-[#13343B]">{service.name_ar}</h4>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => handleEditClick(service)}
                                            className="text-gray-400 hover:text-[#21808D] transition-colors"
                                            title="تعديل الخدمة"
                                        >
                                            <i className="fas fa-edit"></i>
                                        </button>
                                        <button
                                            onClick={() => handleDelete(service)}
                                            className="text-gray-400 hover:text-red-500 transition-colors"
                                            title="حذف الخدمة"
                                        >
                                            <i className="fas fa-trash"></i>
                                        </button>
                                    </div>
                                </div>
                                <p className="text-xs text-gray-500 mb-3 h-10 overflow-hidden">{service.description_ar}</p>
                                <div className="flex justify-between items-center text-sm font-bold bg-gray-50 p-2 rounded-lg">
                                    <span className="text-[#21808D]">
                                        {service.type === 'consultation' ? 'حسب المعاينة' : `${service.price} ${getUnitSuffix(service.type)}`}
                                    </span>
                                    <span className="text-xs text-gray-500 font-normal border border-gray-200 px-2 py-0.5 rounded-full">
                                        {getCategoryName(service.category)}
                                    </span>
                                </div>
                            </>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
};

export default ServicesManager;
