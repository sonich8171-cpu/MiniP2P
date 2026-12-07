import { FormEvent, useMemo, useState } from 'react';
import { Pencil, Plus, Search, X } from 'lucide-react';
import { Material, MiniP2PState, Supplier } from '../types/p2p';
import { formatINR, formatNumber } from '../utils/p2pEngine';
import { StatusLabel } from './StatusLabel';

interface MasterDataModuleProps {
  state: MiniP2PState;
  onAddSupplier: (input: Omit<Supplier, 'id' | 'code'>) => void;
  onUpdateSupplier: (id: string, patch: Partial<Omit<Supplier, 'id' | 'code'>>) => void;
  onAddMaterial: (input: Omit<Material, 'id' | 'code'>) => void;
  onUpdateMaterial: (id: string, patch: Partial<Omit<Material, 'id' | 'code'>>) => void;
}

type MasterTab = 'suppliers' | 'materials';

const CATEGORIES = [
  'Raw Metals',
  'Machined Parts',
  'Bearings & Motion',
  'Polymers & Seals',
  'Fasteners',
  'Fluids & Coolants',
];

export function MasterDataModule({
  state,
  onAddSupplier,
  onUpdateSupplier,
  onAddMaterial,
  onUpdateMaterial,
}: MasterDataModuleProps) {
  const [activeTab, setActiveTab] = useState<MasterTab>('suppliers');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  // Supplier Modal State
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [supName, setSupName] = useState('');
  const [supCategory, setSupCategory] = useState(CATEGORIES[0]);
  const [supCity, setSupCity] = useState('');
  const [supState, setSupState] = useState('');
  const [supContact, setSupContact] = useState('');
  const [supEmail, setSupEmail] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supTerms, setSupTerms] = useState<Supplier['paymentTerms']>('Net 30');
  const [supGstin, setSupGstin] = useState('');
  const [supStatus, setSupStatus] = useState<Supplier['status']>('Active');

  // Material Modal State
  const [materialModalOpen, setMaterialModalOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<Material | null>(null);
  const [matName, setMatName] = useState('');
  const [matCategory, setMatCategory] = useState(CATEGORIES[0]);
  const [matUnit, setMatUnit] = useState<Material['unit']>('kg');
  const [matPrice, setMatPrice] = useState<number>(100);
  const [matStock, setMatStock] = useState<number>(100);
  const [matReorder, setMatReorder] = useState<number>(50);
  const [matPrefSup, setMatPrefSup] = useState<string>(state.suppliers[0]?.id || '');
  const [matSloc, setMatSloc] = useState('SLOC-RM01');

  const openNewSupplierModal = () => {
    setEditingSupplier(null);
    setSupName('');
    setSupCategory(CATEGORIES[0]);
    setSupCity('');
    setSupState('');
    setSupContact('');
    setSupEmail('');
    setSupPhone('');
    setSupTerms('Net 30');
    setSupGstin('');
    setSupStatus('Active');
    setSupplierModalOpen(true);
  };

  const openEditSupplierModal = (s: Supplier) => {
    setEditingSupplier(s);
    setSupName(s.name);
    setSupCategory(s.category);
    setSupCity(s.city);
    setSupState(s.state);
    setSupContact(s.contactPerson);
    setSupEmail(s.email);
    setSupPhone(s.phone);
    setSupTerms(s.paymentTerms);
    setSupGstin(s.gstin);
    setSupStatus(s.status);
    setSupplierModalOpen(true);
  };

  const handleSaveSupplier = (e: FormEvent) => {
    e.preventDefault();
    const payload = {
      name: supName.trim(),
      category: supCategory,
      city: supCity.trim(),
      state: supState.trim(),
      contactPerson: supContact.trim(),
      email: supEmail.trim(),
      phone: supPhone.trim(),
      paymentTerms: supTerms,
      gstin: supGstin.trim().toUpperCase(),
      status: supStatus,
    };
    if (editingSupplier) {
      onUpdateSupplier(editingSupplier.id, payload);
    } else {
      onAddSupplier(payload);
    }
    setSupplierModalOpen(false);
  };

  const openNewMaterialModal = () => {
    setEditingMaterial(null);
    setMatName('');
    setMatCategory(CATEGORIES[0]);
    setMatUnit('kg');
    setMatPrice(150);
    setMatStock(200);
    setMatReorder(100);
    setMatPrefSup(state.suppliers[0]?.id || '');
    setMatSloc('SLOC-RM01');
    setMaterialModalOpen(true);
  };

  const openEditMaterialModal = (m: Material) => {
    setEditingMaterial(m);
    setMatName(m.name);
    setMatCategory(m.category);
    setMatUnit(m.unit);
    setMatPrice(m.standardPrice);
    setMatStock(m.stockQty);
    setMatReorder(m.reorderPoint);
    setMatPrefSup(m.preferredSupplierId);
    setMatSloc(m.storageLocation);
    setMaterialModalOpen(true);
  };

  const handleSaveMaterial = (e: FormEvent) => {
    e.preventDefault();
    const payload = {
      name: matName.trim(),
      category: matCategory,
      unit: matUnit,
      standardPrice: Number(matPrice),
      stockQty: Number(matStock),
      reorderPoint: Number(matReorder),
      preferredSupplierId: matPrefSup,
      storageLocation: matSloc.trim().toUpperCase(),
    };
    if (editingMaterial) {
      onUpdateMaterial(editingMaterial.id, payload);
    } else {
      onAddMaterial(payload);
    }
    setMaterialModalOpen(false);
  };

  const filteredSuppliers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.suppliers.filter((s) => {
      if (categoryFilter !== 'ALL' && s.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        s.code.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        s.contactPerson.toLowerCase().includes(q)
      );
    });
  }, [state.suppliers, searchQuery, categoryFilter]);

  const filteredMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.materials.filter((m) => {
      if (categoryFilter !== 'ALL' && m.category !== categoryFilter) return false;
      if (lowStockOnly && m.stockQty > m.reorderPoint) return false;
      if (!q) return true;
      return (
        m.code.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        m.storageLocation.toLowerCase().includes(q)
      );
    });
  }, [state.materials, searchQuery, categoryFilter, lowStockOnly]);

  const getSupplierName = (id: string) =>
    state.suppliers.find((s) => s.id === id)?.name || 'Unassigned';

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => setActiveTab('suppliers')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-sm whitespace-nowrap transition-colors ${
                activeTab === 'suppliers'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Supplier Master ({state.suppliers.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('materials')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-sm whitespace-nowrap transition-colors ${
                activeTab === 'materials'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Material Master ({state.materials.length})
            </button>
          </div>

          <button
            type="button"
            onClick={
              activeTab === 'suppliers' ? openNewSupplierModal : openNewMaterialModal
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0A6ED1] rounded-md hover:bg-[#0854A0] transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            {activeTab === 'suppliers' ? 'Add Supplier' : 'Add Material'}
          </button>
        </div>

        {/* Search & Filter Row */}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'suppliers'
                  ? 'Search code, vendor name, city...'
                  : 'Search material code, name, SLOC...'
              }
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-[#0A6ED1]"
            />
          </div>

          <select
            aria-label="Filter master records by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="border border-slate-200 rounded-md px-2.5 py-1.5 text-xs text-slate-700 bg-white focus:outline-none focus:border-[#0A6ED1]"
          >
            <option value="ALL">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          {activeTab === 'materials' && (
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 px-2.5 py-1.5 border border-slate-200 rounded-md cursor-pointer select-none hover:bg-slate-50">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => setLowStockOnly(e.target.checked)}
                className="accent-[#0A6ED1]"
              />
              <span>Low Stock Only</span>
            </label>
          )}
        </div>

        {/* Suppliers Table */}
        {activeTab === 'suppliers' && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-3">Vendor Code</th>
                  <th className="py-2.5 pr-3">Supplier Name &amp; Category</th>
                  <th className="py-2.5 pr-3">Location</th>
                  <th className="py-2.5 pr-3">Primary Contact</th>
                  <th className="py-2.5 pr-3">Terms &amp; GSTIN</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredSuppliers.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {s.code}
                    </td>
                    <td className="py-3 pr-3">
                      <div className="text-xs font-semibold text-slate-900">
                        {s.name}
                      </div>
                      <div className="text-xs text-slate-500">{s.category}</div>
                    </td>
                    <td className="py-3 pr-3 text-xs text-slate-700 whitespace-nowrap">
                      {s.city}, {s.state}
                    </td>
                    <td className="py-3 pr-3 text-xs">
                      <div className="text-slate-900">{s.contactPerson}</div>
                      <div className="text-slate-500">{s.email}</div>
                    </td>
                    <td className="py-3 pr-3 text-xs whitespace-nowrap">
                      <div className="font-medium text-slate-800">{s.paymentTerms}</div>
                      <div className="font-mono text-[11px] text-slate-500">{s.gstin}</div>
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap">
                      <StatusLabel
                        label={s.status}
                        tone={s.status === 'Active' ? 'success' : 'neutral'}
                        icon={s.status === 'Active' ? 'check' : 'x'}
                      />
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditSupplierModal(s)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-100"
                      >
                        <Pencil className="w-3 h-3" aria-hidden="true" />
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Materials Table */}
        {activeTab === 'materials' && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-3">Material Code</th>
                  <th className="py-2.5 pr-3">Description &amp; Category</th>
                  <th className="py-2.5 pr-3 text-right">Std Price</th>
                  <th className="py-2.5 pr-3 text-right">Current Stock</th>
                  <th className="py-2.5 pr-3 text-right">Reorder Pt</th>
                  <th className="py-2.5 pr-3">SLOC &amp; Preferred Vendor</th>
                  <th className="py-2.5 pr-3">Stock Health</th>
                  <th className="py-2.5 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredMaterials.map((m) => {
                  const isLow = m.stockQty <= m.reorderPoint;
                  return (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="py-3 pr-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                        {m.code}
                      </td>
                      <td className="py-3 pr-3">
                        <div className="text-xs font-semibold text-slate-900">
                          {m.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {m.category} · UoM: {m.unit}
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-right font-mono text-xs tabular-nums text-slate-900 whitespace-nowrap">
                        {formatINR(m.standardPrice)}/{m.unit}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono text-xs font-bold tabular-nums text-slate-900 whitespace-nowrap">
                        {formatNumber(m.stockQty)} {m.unit}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                        {formatNumber(m.reorderPoint)} {m.unit}
                      </td>
                      <td className="py-3 pr-3 text-xs">
                        <div className="font-mono text-slate-800">{m.storageLocation}</div>
                        <div className="text-slate-500">
                          {getSupplierName(m.preferredSupplierId)}
                        </div>
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap">
                        <StatusLabel
                          label={isLow ? 'Low Stock' : 'Healthy'}
                          tone={isLow ? 'warning' : 'success'}
                          icon={isLow ? 'alert' : 'check'}
                        />
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditMaterialModal(m)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-100"
                        >
                          <Pencil className="w-3 h-3" aria-hidden="true" />
                          Edit
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Supplier Add/Edit Modal */}
      {supplierModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingSupplier ? 'Edit Supplier' : 'Add Supplier'}
        >
          <div className="bg-white border border-slate-200 rounded-lg max-w-xl w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-semibold text-slate-900">
                {editingSupplier
                  ? `Edit Supplier (${editingSupplier.code})`
                  : 'Add New Supplier'}
              </h3>
              <button
                type="button"
                onClick={() => setSupplierModalOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSupplier} className="mt-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Legal Supplier Name
                  </label>
                  <input
                    type="text"
                    required
                    value={supName}
                    onChange={(e) => setSupName(e.target.value)}
                    placeholder="e.g. Kalyani Precision Forgings"
                    className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:border-[#0A6ED1]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={supCategory}
                    onChange={(e) => setSupCategory(e.target.value)}
                    className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm bg-white focus:outline-none focus:border-[#0A6ED1]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Payment Terms
                  </label>
                  <select
                    value={supTerms}
                    onChange={(e) =>
                      setSupTerms(e.target.value as Supplier['paymentTerms'])
                    }
                    className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm bg-white focus:outline-none focus:border-[#0A6ED1]"
                  >
                    <option value="Net 15">Net 15</option>
                    <option value="Net 30">Net 30</option>
                    <option value="Net 45">Net 45</option>
                    <option value="Net 60">Net 60</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    required
                    value={supCity}
                    onChange={(e) => setSupCity(e.target.value)}
                    className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:border-[#0A6ED1]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    State
                  </label>
                  <input
                    type="text"
                    required
                    value={supState}
                    onChange={(e) => setSupState(e.target.value)}
                    className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:border-[#0A6ED1]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Contact Person
                  </label>
                  <input
                    type="text"
                    required
                    value={supContact}
                    onChange={(e) => setSupContact(e.target.value)}
                    className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:border-[#0A6ED1]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={supEmail}
                    onChange={(e) => setSupEmail(e.target.value)}
                    className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:border-[#0A6ED1]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Phone
                  </label>
                  <input
                    type="text"
                    required
                    value={supPhone}
                    onChange={(e) => setSupPhone(e.target.value)}
                    className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:border-[#0A6ED1]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    GSTIN / Tax ID
                  </label>
                  <input
                    type="text"
                    required
                    value={supGstin}
                    onChange={(e) => setSupGstin(e.target.value)}
                    className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm font-mono focus:outline-none focus:border-[#0A6ED1]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Account Status
                  </label>
                  <select
                    value={supStatus}
                    onChange={(e) =>
                      setSupStatus(e.target.value as Supplier['status'])
                    }
                    className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm bg-white focus:outline-none focus:border-[#0A6ED1]"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSupplierModalOpen(false)}
                  className="px-3.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-[#0A6ED1] rounded-md hover:bg-[#0854A0]"
                >
                  {editingSupplier ? 'Save Changes' : 'Create Supplier'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Material Add/Edit Modal */}
      {materialModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingMaterial ? 'Edit Material' : 'Add Material'}
        >
          <div className="bg-white border border-slate-200 rounded-lg max-w-xl w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-semibold text-slate-900">
                {editingMaterial
                  ? `Edit Material (${editingMaterial.code})`
                  : 'Add New Material'}
              </h3>
              <button
                type="button"
                onClick={() => setMaterialModalOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveMaterial} className="mt-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Material Description
                  </label>
                  <input
                    type="text"
                    required
                    value={matName}
                    onChange={(e) => setMatName(e.target.value)}
                    placeholder="e.g. Stainless Steel Rod 16mm"
                    className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:border-[#0A6ED1]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={matCategory}
                    onChange={(e) => setMatCategory(e.target.value)}
                    className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm bg-white focus:outline-none focus:border-[#0A6ED1]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Unit of Measure
                  </label>
                  <select
                    value={matUnit}
                    onChange={(e) =>
                      setMatUnit(e.target.value as Material['unit'])
                    }
                    className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm bg-white focus:outline-none focus:border-[#0A6ED1]"
                  >
                    <option value="kg">kg (Kilograms)</option>
                    <option value="pcs">pcs (Pieces)</option>
                    <option value="m">m (Meters)</option>
                    <option value="L">L (Liters)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Standard Price (INR ₹)
                  </label>
                  <input
                    type="number"
                    min={1}
                    step="0.01"
                    required
                    value={matPrice}
                    onChange={(e) => setMatPrice(Number(e.target.value))}
                    className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm font-mono tabular-nums focus:outline-none focus:border-[#0A6ED1]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Current Stock Qty
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    required
                    value={matStock}
                    onChange={(e) => setMatStock(Number(e.target.value))}
                    className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm font-mono tabular-nums focus:outline-none focus:border-[#0A6ED1]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Reorder Point
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    required
                    value={matReorder}
                    onChange={(e) => setMatReorder(Number(e.target.value))}
                    className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm font-mono tabular-nums focus:outline-none focus:border-[#0A6ED1]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Storage Location
                  </label>
                  <input
                    type="text"
                    required
                    value={matSloc}
                    onChange={(e) => setMatSloc(e.target.value)}
                    className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm font-mono focus:outline-none focus:border-[#0A6ED1]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Preferred Supplier
                  </label>
                  <select
                    value={matPrefSup}
                    onChange={(e) => setMatPrefSup(e.target.value)}
                    className="w-full border border-slate-200 rounded-md px-3 py-1.5 text-sm bg-white focus:outline-none focus:border-[#0A6ED1]"
                  >
                    {state.suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} — {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-4 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setMaterialModalOpen(false)}
                  className="px-3.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-[#0A6ED1] rounded-md hover:bg-[#0854A0]"
                >
                  {editingMaterial ? 'Save Changes' : 'Create Material'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
