import React, { useEffect, useState } from 'react';
import {
  CmsFooterConfig,
  CmsNavItem,
  PublicFacultyCard
} from '../../types';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Menu,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Users
} from 'lucide-react';

interface CmsNavFooterFacultyPanelProps {
  initialNav?: CmsNavItem[];
  initialFooter?: CmsFooterConfig;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
  onRefreshParent?: () => void;
}

export const CmsNavFooterFacultyPanel: React.FC<CmsNavFooterFacultyPanelProps> = ({
  initialNav = [],
  initialFooter,
  onNotify,
  onError,
  onRefreshParent
}) => {
  const { t } = useLanguage();
  const { hasPermission } = useAuth();
  const canManageNav = hasPermission('website.manage_navigation') || hasPermission('website.edit') || hasPermission('cms_publish');
  const canEditFaculty = hasPermission('website.edit') || hasPermission('content_manage') || hasPermission('cms_publish');

  const [navItems, setNavItems] = useState<CmsNavItem[]>(initialNav);
  const [footerConfig, setFooterConfig] = useState<CmsFooterConfig>(
    initialFooter || { columns: [], showContact: true, showSocial: true }
  );
  const [facultyList, setFacultyList] = useState<PublicFacultyCard[]>([]);
  const [editingFaculty, setEditingFaculty] = useState<PublicFacultyCard | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setNavItems(initialNav);
  }, [initialNav]);

  useEffect(() => {
    if (initialFooter) setFooterConfig(initialFooter);
  }, [initialFooter]);

  useEffect(() => {
    api.getAdminCmsFaculty().then(list => {
      setFacultyList(list);
      if (list.length > 0 && !editingFaculty) setEditingFaculty(list[0]);
    }).catch(() => {});
  }, []);

  const moveNav = (idx: number, dir: -1 | 1) => {
    const next = idx + dir;
    if (next < 0 || next >= navItems.length) return;
    const copy = [...navItems];
    const [item] = copy.splice(idx, 1);
    copy.splice(next, 0, item);
    setNavItems(copy.map((it, i) => ({ ...it, order: i + 1 })));
  };

  const handleSaveNav = async () => {
    if (!canManageNav) return;
    try {
      setSaving(true);
      const res = await api.saveCmsNavigation(navItems.map((it, idx) => ({ ...it, order: idx + 1 })));
      setNavItems(res.navigationMenu);
      onRefreshParent?.();
      onNotify(t('নেভিগেশন মেনু সংরক্ষিত হয়েছে।', 'Navigation menu updated.'));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save navigation');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveFooter = async () => {
    if (!canManageNav) return;
    try {
      setSaving(true);
      const res = await api.saveCmsFooter(footerConfig);
      setFooterConfig(res.footerConfig);
      onRefreshParent?.();
      onNotify(t('ফুটার কনফিগারেশন সংরক্ষিত হয়েছে।', 'Footer configuration saved.'));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save footer');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveFaculty = async () => {
    if (!canEditFaculty || !editingFaculty) return;
    try {
      setSaving(true);
      const res = await api.saveAdminCmsFaculty(editingFaculty);
      setFacultyList(res.faculty);
      onRefreshParent?.();
      onNotify(t('শিক্ষকের ওয়েবসাইট প্রোফাইল আপডেট হয়েছে।', 'Faculty website showcase updated.'));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to update faculty profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 text-xs">
      {/* Header Navigation Editor */}
      <div className="bg-white dark:bg-[#161616] rounded-2xl border border-neutral-200 dark:border-white/10 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 dark:border-white/10 pb-2">
          <h4 className="text-sm font-black text-neutral-900 dark:text-white flex items-center gap-2">
            <Menu className="w-4 h-4 text-[#FF9933]" />
            <span>{t('হেডার নেভিগেশন মেনু এডিটর', 'Header Navigation CMS')} ({navItems.length})</span>
          </h4>
          {canManageNav && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setNavItems(prev => [
                    ...prev,
                    {
                      id: `nav-${Date.now()}`,
                      label: 'New Link',
                      labelBn: 'নতুন লিঙ্ক',
                      target: '/about',
                      targetType: 'internal',
                      visible: true,
                      order: prev.length + 1
                    }
                  ])
                }
                className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 font-bold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Item</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveNav}
                className="px-4 py-1.5 rounded-lg bg-[#FF9933] text-black font-black flex items-center gap-1"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Navigation</span>
              </button>
            </div>
          )}
        </div>

        <div className="space-y-2.5">
          {navItems.map((item, idx) => (
            <div key={item.id} className="p-3 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/5 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  disabled={!canManageNav}
                  value={item.label}
                  onChange={e => setNavItems(prev => prev.map(x => (x.id === item.id ? { ...x, label: e.target.value } : x)))}
                  placeholder="Label (EN)"
                  className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                />
                <input
                  type="text"
                  disabled={!canManageNav}
                  value={item.labelBn}
                  onChange={e => setNavItems(prev => prev.map(x => (x.id === item.id ? { ...x, labelBn: e.target.value } : x)))}
                  placeholder="Label (BN)"
                  className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                />
                <input
                  type="text"
                  disabled={!canManageNav}
                  value={item.target}
                  onChange={e => setNavItems(prev => prev.map(x => (x.id === item.id ? { ...x, target: e.target.value } : x)))}
                  placeholder="/programs or https://..."
                  className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] font-mono"
                />
                <div className="sm:col-span-3 flex items-center justify-end gap-1">
                  <button
                    type="button"
                    disabled={!canManageNav || idx === 0}
                    onClick={() => moveNav(idx, -1)}
                    className="p-1.5 rounded hover:bg-neutral-200 dark:hover:bg-white/10 disabled:opacity-30"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={!canManageNav || idx === navItems.length - 1}
                    onClick={() => moveNav(idx, 1)}
                    className="p-1.5 rounded hover:bg-neutral-200 dark:hover:bg-white/10 disabled:opacity-30"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={!canManageNav}
                    onClick={() => setNavItems(prev => prev.map(x => (x.id === item.id ? { ...x, visible: !x.visible } : x)))}
                    className="p-1.5 rounded hover:bg-neutral-200 dark:hover:bg-white/10"
                  >
                    {item.visible ? <Eye className="w-3.5 h-3.5 text-emerald-600" /> : <EyeOff className="w-3.5 h-3.5 text-neutral-400" />}
                  </button>
                  {canManageNav && (
                    <button
                      type="button"
                      onClick={() => setNavItems(prev => prev.filter(x => x.id !== item.id))}
                      className="p-1.5 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Footer Columns Editor */}
      <div className="bg-white dark:bg-[#161616] rounded-2xl border border-neutral-200 dark:border-white/10 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 dark:border-white/10 pb-2">
          <h4 className="text-sm font-black text-neutral-900 dark:text-white">
            {t('ফুটার কলাম ও ট্যাগলাইন এডিটর', 'Footer Columns & Tagline CMS')}
          </h4>
          {canManageNav && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveFooter}
              className="px-4 py-1.5 rounded-lg bg-[#FF9933] text-black font-black flex items-center gap-1"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Footer</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            type="text"
            disabled={!canManageNav}
            value={footerConfig.taglineOverride || ''}
            onChange={e => setFooterConfig({ ...footerConfig, taglineOverride: e.target.value })}
            placeholder="Footer Tagline Override (EN)"
            className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
          />
          <input
            type="text"
            disabled={!canManageNav}
            value={footerConfig.taglineOverrideBn || ''}
            onChange={e => setFooterConfig({ ...footerConfig, taglineOverrideBn: e.target.value })}
            placeholder="Footer Tagline Override (BN)"
            className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(footerConfig.columns || []).map(col => (
            <div key={col.id} className="p-4 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/5 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  disabled={!canManageNav}
                  value={col.title}
                  onChange={e =>
                    setFooterConfig({
                      ...footerConfig,
                      columns: footerConfig.columns.map(c => (c.id === col.id ? { ...c, title: e.target.value } : c))
                    })
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] font-bold"
                />
                <input
                  type="text"
                  disabled={!canManageNav}
                  value={col.titleBn}
                  onChange={e =>
                    setFooterConfig({
                      ...footerConfig,
                      columns: footerConfig.columns.map(c => (c.id === col.id ? { ...c, titleBn: e.target.value } : c))
                    })
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                />
              </div>

              <div className="space-y-1.5">
                {col.links.map(lk => (
                  <div key={lk.id} className="grid grid-cols-12 gap-1.5 items-center">
                    <input
                      type="text"
                      disabled={!canManageNav}
                      value={lk.label}
                      onChange={e =>
                        setFooterConfig({
                          ...footerConfig,
                          columns: footerConfig.columns.map(c =>
                            c.id === col.id
                              ? { ...c, links: c.links.map(l => (l.id === lk.id ? { ...l, label: e.target.value } : l)) }
                              : c
                          )
                        })
                      }
                      className="col-span-5 px-2 py-1 rounded border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
                    />
                    <input
                      type="text"
                      disabled={!canManageNav}
                      value={lk.target}
                      onChange={e =>
                        setFooterConfig({
                          ...footerConfig,
                          columns: footerConfig.columns.map(c =>
                            c.id === col.id
                              ? { ...c, links: c.links.map(l => (l.id === lk.id ? { ...l, target: e.target.value } : l)) }
                              : c
                          )
                        })
                      }
                      className="col-span-5 px-2 py-1 rounded border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111] font-mono"
                    />
                    <button
                      type="button"
                      disabled={!canManageNav}
                      onClick={() =>
                        setFooterConfig({
                          ...footerConfig,
                          columns: footerConfig.columns.map(c =>
                            c.id === col.id
                              ? { ...c, links: c.links.map(l => (l.id === lk.id ? { ...l, visible: !l.visible } : l)) }
                              : c
                          )
                        })
                      }
                      className="col-span-2 p-1 text-center"
                    >
                      {lk.visible ? <Eye className="w-3.5 h-3.5 text-emerald-600 mx-auto" /> : <EyeOff className="w-3.5 h-3.5 text-neutral-400 mx-auto" />}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Faculty Showcase CMS */}
      <div className="bg-white dark:bg-[#161616] rounded-2xl border border-neutral-200 dark:border-white/10 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 dark:border-white/10 pb-2">
          <h4 className="text-sm font-black text-neutral-900 dark:text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-[#FF9933]" />
            <span>{t('শিক্ষক ওয়েবসাইট শোকেস সিএমএস', 'Faculty Website Showcase CMS')} ({facultyList.length})</span>
          </h4>
          {canEditFaculty && editingFaculty && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveFaculty}
              className="px-4 py-1.5 rounded-lg bg-[#FF9933] text-black font-black flex items-center gap-1"
            >
              {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>Save Faculty Showcase</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {facultyList.map(f => (
            <button
              key={f.id}
              type="button"
              onClick={() => setEditingFaculty(f)}
              className={`px-3 py-1.5 rounded-lg font-bold border ${
                editingFaculty?.id === f.id
                  ? 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black border-[#111111] dark:border-[#FF9933]'
                  : 'border-neutral-300 dark:border-white/10 text-neutral-700 dark:text-gray-300'
              }`}
            >
              {f.name}
            </button>
          ))}
        </div>

        {editingFaculty && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
            <input
              type="text"
              disabled={!canEditFaculty}
              value={editingFaculty.designation || ''}
              onChange={e => setEditingFaculty({ ...editingFaculty, designation: e.target.value })}
              placeholder="Designation (EN)"
              className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
            />
            <input
              type="text"
              disabled={!canEditFaculty}
              value={editingFaculty.designationBn || ''}
              onChange={e => setEditingFaculty({ ...editingFaculty, designationBn: e.target.value })}
              placeholder="Designation (BN)"
              className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
            />
            <input
              type="text"
              disabled={!canEditFaculty}
              value={editingFaculty.qualification || ''}
              onChange={e => setEditingFaculty({ ...editingFaculty, qualification: e.target.value })}
              placeholder="Qualification (e.g. M.Sc. Physics)"
              className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
            />
            <input
              type="text"
              disabled={!canEditFaculty}
              value={editingFaculty.experience || ''}
              onChange={e => setEditingFaculty({ ...editingFaculty, experience: e.target.value })}
              placeholder="Experience (e.g. 12+ Years)"
              className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
            />
            <textarea
              rows={2}
              disabled={!canEditFaculty}
              value={editingFaculty.bio || ''}
              onChange={e => setEditingFaculty({ ...editingFaculty, bio: e.target.value })}
              placeholder="Public Bio (EN)"
              className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
            />
            <textarea
              rows={2}
              disabled={!canEditFaculty}
              value={editingFaculty.bioBn || ''}
              onChange={e => setEditingFaculty({ ...editingFaculty, bioBn: e.target.value })}
              placeholder="Public Bio (BN)"
              className="px-3 py-2 rounded-xl border border-neutral-300 dark:border-white/10 bg-white dark:bg-white/5"
            />
            <label className="flex items-center gap-2 font-bold cursor-pointer">
              <input
                type="checkbox"
                disabled={!canEditFaculty}
                checked={editingFaculty.showOnWebsite !== false}
                onChange={e => setEditingFaculty({ ...editingFaculty, showOnWebsite: e.target.checked })}
                className="accent-[#FF9933]"
              />
              <span>Show on Public Website</span>
            </label>
            <div className="flex items-center gap-3">
              <label className="font-bold">Display Order:</label>
              <input
                type="number"
                min={1}
                disabled={!canEditFaculty}
                value={editingFaculty.displayOrder ?? 1}
                onChange={e => setEditingFaculty({ ...editingFaculty, displayOrder: Number(e.target.value) || 1 })}
                className="w-20 px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-[#111111]"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
