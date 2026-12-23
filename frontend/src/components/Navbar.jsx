import { useContext, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  Bookmark, CalendarDays, ChevronDown, CircleAlert, Globe, Inbox, LogOut,
  Menu, Monitor, Moon, Network, Package, RotateCcw, Settings, Sparkles, Star, Sun, Swords,
  UserCircle, Users, X, Zap,
} from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useMessage } from '../context/MessageContext';
import { useInbox } from '../context/InboxContext';
import SeasonRewardBadge from './SeasonRewardBadge';
import GoldIcon from './GoldIcon';
import StreakIndicator from './StreakIndicator';
import InboxDropdown from './InboxDropdown';
import SavedContent from './SavedContent';
import { API_URL } from '../config';
import '../styles/Navbar.css';

const groups = [
  {
    id: 'practice', label: 'Practice',
    links: [
      { to: '/linux', icon: Monitor, label: 'Linux', description: 'Shell commands and exercises' },
      { to: '/network', icon: Globe, label: 'Network', description: 'Networking questions and protocols' },
      { to: '/network-lab/problems', icon: Network, label: 'Network Lab', description: 'Build and troubleshoot networks' },
      { to: '/is', icon: CircleAlert, label: 'IS/Debug', description: 'Information systems and debugging', rootOnly: true },
    ],
  },
  {
    id: 'community', label: 'Community',
    links: [
      { to: '/events', icon: CalendarDays, label: 'Events', description: 'Upcoming competitions and results' },
      { to: '/forum', icon: Users, label: 'Forum', description: 'Ask questions and share solutions' },
      { to: '/arena', icon: Swords, label: 'Arena', description: 'Compete with other players' },
      { to: '/leaderboard', icon: Star, label: 'Leaderboard', description: 'See the current rankings' },
    ],
  },
];

function NavGroup({ group, isRoot, compact, open, onOpen, onClose }) {
  const preview = useRef(false);
  const { id, label, links } = group;

  function enter(event) {
    if (compact || event.pointerType !== 'mouse' || open) return;
    preview.current = true;
    onOpen();
  }

  function leave() {
    if (preview.current) onClose();
    preview.current = false;
  }

  function toggle() {
    // The first click keeps a hover preview open. Touch and keyboard toggle directly.
    if (open && !preview.current) onClose();
    else onOpen();
    preview.current = false;
  }

  return (
    <div className="nav-group" onPointerEnter={enter} onPointerLeave={leave}>
      <button type="button" className="nav-link" onClick={toggle}
        aria-expanded={open} aria-controls={`nav-${id}`}>
        {label}<ChevronDown size={14} aria-hidden="true" />
      </button>
      <div className="nav-flyout" id={`nav-${id}`} hidden={!open}>
        <div className="nav-panel nav-options">
          {links.filter(link => !link.rootOnly || isRoot).map(({ to, icon: Icon, label, description }) => (
            <NavLink key={to} to={to} className="nav-option">
              <Icon size={18} strokeWidth={1.7} aria-hidden="true" />
              <span>{label}<small>{description}</small></span>
            </NavLink>
          ))}
        </div>
      </div>
    </div>
  );
}

const inventoryIcons = { Zap, Sparkles, RotateCcw };

function InventoryDropdown({ user, items, usingItem, onUse }) {
  const boosts = user.activeBoosts || [];
  const hasMultiplier = boosts.some(boost => boost.type === 'xp_multiplier' && new Date(boost.expiresAt) > new Date());

  return (
    <div className="nav-panel inventory-dropdown" id="nav-inventory">
      <h3 className="inventory-header">Inventory</h3>
      {(boosts.length > 0 || user.xpPrivilege > 1) && (
        <div className="active-boosts-section">
          <h4>Active boosts</h4>
          {boosts.map((boost, index) => (
            <div key={index} className="inventory-item">
              <Zap size={17} aria-hidden="true" />
              <span>{boost.multiplier}x XP Boost</span>
              <small>{Math.max(0, Math.ceil((new Date(boost.expiresAt) - new Date()) / 60000))} min</small>
            </div>
          ))}
          {user.xpPrivilege > 1 && (
            <div className="inventory-item">
              <Zap size={17} aria-hidden="true" />
              <span>{user.xpPrivilege}x XP Privilege</span>
              <small>Permanent</small>
            </div>
          )}
        </div>
      )}
      {items.length > 0 ? items.map((item, index) => {
        const Icon = inventoryIcons[item.icon] ?? Package;
        const active = item.category === 'boost' && hasMultiplier;
        return (
          <div key={item.itemId ?? index} className="inventory-item" title={item.name}>
            <Icon size={17} aria-hidden="true" />
            <span>
              {item.name}
              <small>{item.category === 'reset' ? `×${item.quantity}` : `${item.quantity} × ${item.duration} min`}</small>
            </span>
            <button type="button" className="inventory-use-btn" onClick={() => onUse(item.itemId)}
              disabled={usingItem || active}>
              {usingItem ? 'Using…' : active ? 'Active' : 'Use'}
            </button>
          </div>
        );
      }) : (
        <div className="inventory-empty">
          <Package size={24} strokeWidth={1.6} aria-hidden="true" />
          No items in inventory
        </div>
      )}
    </div>
  );
}

const compactNav = '(max-width: 960px)';

export default function Navbar() {
  const { user, logout, updateUser } = useContext(AuthContext);
  const { theme, toggleTheme } = useTheme();
  const { showMessage } = useMessage();
  const { unreadCount } = useInbox();
  const location = useLocation();
  const nav = useRef(null);
  const [compact, setCompact] = useState(() => window.matchMedia(compactNav).matches);
  const [menuOpen, setMenuOpen] = useState(false);
  const [panel, setPanel] = useState(null);
  const [showSaved, setShowSaved] = useState(false);
  const [usingItem, setUsingItem] = useState(false);
  const [dialog, setDialog] = useState({ show: false, type: '', title: '', message: '' });

  function closeMenus() {
    setPanel(null);
    setMenuOpen(false);
  }

  function toggleTool(name) {
    setMenuOpen(false);
    setPanel(current => current === name ? null : name);
  }

  useEffect(() => {
    const media = window.matchMedia(compactNav);
    const resize = event => setCompact(event.matches);
    media.addEventListener('change', resize);
    return () => media.removeEventListener('change', resize);
  }, []);

  useEffect(closeMenus, [location.key, compact]);

  useEffect(() => {
    if (!panel && !menuOpen) return;

    const trigger = nav.current.querySelector(`[aria-controls="nav-${panel || 'links'}"]`);
    if (menuOpen && panel) {
      trigger?.parentElement.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }

    function dismiss(event) {
      if (!nav.current.contains(event.target)) closeMenus();
      else if (event.type === 'focusin' && panel && event.target.matches(':focus-visible')
        && !trigger?.parentElement.contains(event.target)) setPanel(null);
    }

    function escape(event) {
      if (event.key !== 'Escape') return;
      if (panel) setPanel(null);
      else setMenuOpen(false);
      if (nav.current.contains(document.activeElement)) trigger?.focus();
    }

    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [menuOpen, panel]);

  const handleUseItem = async (itemId) => {
    if (usingItem) return; // Prevent spam

    try {
      setUsingItem(true);

      const response = await fetch(`${API_URL}/shop/use/${itemId}`, {
        method: 'POST',
        credentials: 'include'
      });

      const data = await response.json();

      if (data.success) {
        updateUser({
          inventory: data.inventory,
          activeBoosts: data.activeBoosts
        });
        setDialog({
          show: true,
          type: 'success',
          title: 'Item Used Successfully!',
          message: data.message
        });
        setPanel(null);
      } else {
        setDialog({
          show: true,
          type: 'error',
          title: 'Failed to Use Item',
          message: data.message
        });
      }
    } catch (error) {
      console.error('Error using item:', error);
      setDialog({
        show: true,
        type: 'error',
        title: 'Failed to Use Item',
        message: 'Failed to use item. Please try again.'
      });
    } finally {
      setTimeout(() => {
        setUsingItem(false);
      }, 1000);
    }
  };

  const closeDialog = () => {
    setDialog({ show: false, type: '', title: '', message: '' });
  };

  const handleLogout = () => {
    logout();
    closeMenus();
  };

  const items = (user?.inventory ?? []).filter(item => item.category !== 'addon');
  const themeLabel = `Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`;
  const tools = (
    <div className="nav-tools">
      <button type="button" className="theme-btn nav-icon" title={themeLabel} aria-label={themeLabel}
        onClick={() => { closeMenus(); toggleTheme(); }}>
        {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
      </button>
      {user && (
        <>
          <div className="nav-tool">
            <button type="button" className="inventory-btn nav-icon" onClick={() => toggleTool('inventory')}
              aria-expanded={panel === 'inventory'} aria-controls={panel === 'inventory' ? 'nav-inventory' : undefined}
              aria-label={`Inventory, ${items.length} items`} title="Inventory">
              <Package size={18} />
              {items.length > 0 && <span className="inventory-badge">{items.length}</span>}
            </button>
            {panel === 'inventory' && (
              <InventoryDropdown user={user} items={items} usingItem={usingItem} onUse={handleUseItem} />
            )}
          </div>
          <div className="nav-tool">
            <button type="button" className="inbox-btn nav-icon" onClick={() => toggleTool('inbox')}
              aria-expanded={panel === 'inbox'} aria-controls={panel === 'inbox' ? 'nav-inbox' : undefined}
              aria-label={`Inbox, ${unreadCount} unread messages`} title="Inbox">
              <Inbox size={18} />
              {unreadCount > 0 && <span className="inbox-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}
            </button>
            <InboxDropdown isOpen={panel === 'inbox'} onClose={() => setPanel(null)} onMessageClick={showMessage} />
          </div>
          <StreakIndicator streak={user.streak} isOpen={panel === 'streak'} onToggle={() => toggleTool('streak')} />
        </>
      )}
    </div>
  );

  return (
    <>
      <nav className={`navbar${compact ? ' nav-compact' : ''}${user ? ' nav-member' : ''}`}
        aria-label="Main" ref={nav} onClick={event => { if (event.target.closest('a')) closeMenus(); }}>
        <div className="nav-content">
          <Link to="/" className="logo" aria-label="NET2077 home">
            <img src={theme === 'dark' ? '/logo-main.png' : '/logo.png'} alt="" className="logo-img" />
          </Link>

          {compact && (
            <>
              {tools}
              <button type="button" className="mobile-menu-btn nav-icon" aria-expanded={menuOpen}
                aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-controls="nav-links"
                onClick={() => { setPanel(null); setMenuOpen(!menuOpen); }}>
                {menuOpen ? <X size={21} /> : <Menu size={21} />}
              </button>
            </>
          )}

          <div className="nav-links" id="nav-links" hidden={compact && !menuOpen}>
            <div className="nav-pages">
              {groups.map(group => (
                <NavGroup key={group.id} group={group} isRoot={user?.role === 'root'} compact={compact}
                  open={panel === group.id} onOpen={() => setPanel(group.id)}
                  onClose={() => setPanel(current => current === group.id ? null : current)} />
              ))}
              <NavLink to="/season" className="nav-link nav-season-link">Season<SeasonRewardBadge /></NavLink>
              <NavLink to="/learn" className="nav-link">Learn</NavLink>
              <NavLink to="/esp32" className="nav-link">ESP32</NavLink>
              {user && <NavLink to="/progress" className="nav-link">Progress</NavLink>}
            </div>

            {!compact && tools}

            <div className="nav-auth">
              {user ? (
                <div className="profile-selector">
                  <button type="button" className="profile-btn" aria-expanded={panel === 'profile'}
                    aria-controls={panel === 'profile' ? 'nav-profile' : undefined}
                    onClick={() => setPanel(panel === 'profile' ? null : 'profile')}>
                    <UserCircle size={18} />
                    <span>{user.username}</span>
                    <ChevronDown size={14} aria-hidden="true" />
                  </button>
                  {panel === 'profile' && (
                    <div className="nav-panel profile-dropdown" id="nav-profile">
                      <NavLink to={`/profile/${user.username}`}><UserCircle size={17} />Profile</NavLink>
                      <button type="button" onClick={() => { closeMenus(); setShowSaved(true); }}>
                        <Bookmark size={17} />Saved Content
                      </button>
                      {user.role === 'root' && <NavLink to="/usage"><Settings size={17} />Dashboard</NavLink>}
                      <NavLink to="/shop" className="profile-gold"><GoldIcon size={17} />Gold <span>{user.gold || 0}</span></NavLink>
                      <button type="button" className="nav-logout" onClick={handleLogout}><LogOut size={17} />Logout</button>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <NavLink to="/login" className="nav-link">Login</NavLink>
                  <NavLink to="/register" className="nav-register">Register</NavLink>
                </>
              )}
            </div>
          </div>
        </div>
      </nav>

      {showSaved && <SavedContent onClose={() => setShowSaved(false)} />}

      {/* Custom Dialog */}
      {dialog.show && (
        <div className="navbar-dialog-overlay" onClick={closeDialog}>
          <div className="navbar-dialog" onClick={(e) => e.stopPropagation()}>
            <div className={`navbar-dialog-header ${dialog.type}`}>
              <div className="navbar-dialog-icon">
                {dialog.type === 'success' ? '✅' : '❌'}
              </div>
              <h3 className="navbar-dialog-title">{dialog.title}</h3>
            </div>
            <div className="navbar-dialog-body">
              <p>{dialog.message}</p>
            </div>
            <div className="navbar-dialog-footer">
              <button className="btn btn-primary" onClick={closeDialog}>
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
