import React, { useState, useEffect } from 'react';
import type { Party } from '../types';
import { Icons } from '../constants';
import './Parties.css';
import { API_URL } from '../config';

interface PartiesProps {
  parties: Party[];
  onUpdate: React.Dispatch<React.SetStateAction<Party[]>>;
}

const PartiesView: React.FC<PartiesProps> = ({ parties, onUpdate }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [newParty, setNewParty] = useState<Partial<Party>>({ 
    type: 'Customer',
    gstType: 'Unregistered/Consumer',
    isShippingAddressEnabled: false,
    balance: 0
  });

  // 1. Fetch Parties on Load
  useEffect(() => {
    fetchParties();
  }, []);

  const fetchParties = async () => {
    const token = localStorage.getItem('auth_token');
    if (!token) return;

    try {
      const res = await fetch(`${API_URL}/api/parties`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        onUpdate(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const filteredParties = parties.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (p.customerName && p.customerName.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (p.phone && p.phone.includes(searchTerm))
  );

  const resetForm = () => {
    setNewParty({ 
      type: 'Customer',
      gstType: 'Unregistered/Consumer',
      isShippingAddressEnabled: false,
      balance: 0,
      name: '', customerName: '', phone: '', email: '', gstin: '', address: '', state: ''
    });
    setEditingId(null);
  };

  const handleEdit = (party: Party) => {
    setNewParty({ ...party });
    setEditingId(party.id);
    setIsAdding(true);
  };

  const handleSave = async (andNew: boolean = false) => {
    if (!newParty.name) return alert("Party Name is required");
    
    setLoading(true);
    const token = localStorage.getItem('auth_token');

    try {
      const url = editingId 
        ? `${API_URL}/api/parties/${editingId}`
        : '${API_URL}/api/parties';
      
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(newParty)
      });

      if (res.ok) {
        const savedParty = await res.json();
        
        onUpdate(prev => {
          if (editingId) {
            return prev.map(p => p.id === editingId ? savedParty : p);
          }
          return [...prev, savedParty];
        });

        if (andNew) {
          resetForm();
        } else {
          setIsAdding(false);
          resetForm();
        }
      } else {
        alert("Failed to save party.");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const deleteParty = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this customer?")) return;

    const token = localStorage.getItem('auth_token');
    try {
      const res = await fetch(`${API_URL}/api/parties/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (res.ok) {
        onUpdate(prev => prev.filter(p => p.id !== id));
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="parties-container">
      
      {/* Header */}
      <div className="parties-header">
        <div className="search-wrapper">
          <Icons.Search className="search-icon" size={20} />
          <input
            type="text"
            placeholder="Search by Company, Name or Phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
        </div>
        <button 
          onClick={() => { resetForm(); setIsAdding(true); }}
          className="btn-add"
        >
          <Icons.Plus size={20} />
          <span>Add Customer</span>
        </button>
      </div>

      {/* Modal */}
      {isAdding && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2>{editingId ? 'Edit Customer' : 'Add Customer'}</h2>
              <button onClick={() => { setIsAdding(false); resetForm(); }} style={{background:'none', border:'none', cursor:'pointer', color:'#94a3b8'}}>
                <Icons.Close size={24} />
              </button>
            </div>

            <div className="modal-body custom-scrollbar">
              <div className="form-grid">
                
                {/* NEW: Party Name & Customer Name Side-by-Side */}
                <div className="form-group">
                  <label className="form-label">Party / Company Name *</label>
                  <input 
                    type="text" placeholder="Ex: Acme Industries Ltd." className="form-input" style={{borderColor:'#3b82f6', borderWidth:'2px'}}
                    value={newParty.name || ''} onChange={e => setNewParty({...newParty, name: e.target.value})}
                    autoFocus
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Customer / Contact Name</label>
                  <input 
                    type="text" placeholder="Ex: Mr. John Doe" className="form-input"
                    value={newParty.customerName || ''} onChange={e => setNewParty({...newParty, customerName: e.target.value})}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">GSTIN</label>
                  <input 
                    type="text" placeholder="Ex: 27ABCDE1234F1Z5" className="form-input"
                    value={newParty.gstin || ''} onChange={e => setNewParty({...newParty, gstin: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Phone Number</label>
                  <input 
                    type="text" placeholder="Contact Number" className="form-input"
                    value={newParty.phone || ''} onChange={e => setNewParty({...newParty, phone: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Email</label>
                  <input 
                    type="email" placeholder="email@address.com" className="form-input"
                    value={newParty.email || ''} onChange={e => setNewParty({...newParty, email: e.target.value})}
                  />
                </div>
                
                <div className="form-group">
                  <label className="form-label">GST Type</label>
                  <select 
                    className="form-input"
                    value={newParty.gstType || 'Unregistered/Consumer'}
                    onChange={e => setNewParty({...newParty, gstType: e.target.value})}
                  >
                    <option value="Unregistered/Consumer">Unregistered/Consumer</option>
                    <option value="Registered Business">Registered Business - Regular</option>
                    <option value="Composition">Registered Business - Composition</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">State</label>
                  <select 
                    className="form-input"
                    value={newParty.state || ''}
                    onChange={e => setNewParty({...newParty, state: e.target.value})}
                  >
                    <option value="">Select State</option>
                    <option value="Maharashtra">Maharashtra</option>
                    <option value="Delhi">Delhi</option>
                    <option value="Karnataka">Karnataka</option>
                    <option value="Gujarat">Gujarat</option>
                  </select>
                </div>

                <div className="form-group full-width">
                  <label className="form-label">Billing Address</label>
                  <textarea 
                    className="form-input textarea" rows={2}
                    value={newParty.billingAddress || ''}
                    onChange={e => setNewParty({...newParty, billingAddress: e.target.value})}
                  />
                  
                  <button 
                    type="button"
                    className="toggle-btn"
                    onClick={() => setNewParty({...newParty, isShippingAddressEnabled: !newParty.isShippingAddressEnabled})}
                  >
                    <Icons.Plus size={12} /> 
                    {newParty.isShippingAddressEnabled ? 'Disable' : 'Enable'} Shipping Address
                  </button>
                </div>

                {newParty.isShippingAddressEnabled && (
                  <div className="form-group full-width" style={{animation: 'fadeIn 0.3s'}}>
                    <label className="form-label">Shipping Address</label>
                    <textarea 
                      className="form-input textarea" rows={2}
                      value={newParty.shippingAddress || ''}
                      onChange={e => setNewParty({...newParty, shippingAddress: e.target.value})}
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="modal-footer">
              <button onClick={() => { setIsAdding(false); resetForm(); }} className="btn-cancel">Cancel</button>
              {!editingId && (
                <button onClick={() => handleSave(true)} disabled={!newParty.name || loading} className="btn-save-new">
                  {loading ? 'Saving...' : 'Save & New'}
                </button>
              )}
              <button onClick={() => handleSave(false)} disabled={!newParty.name || loading} className="btn-save">
                {loading ? 'Saving...' : (editingId ? 'Update' : 'Save')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Grid */}
      <div className="parties-grid">
        {filteredParties.map(party => (
          <div key={party.id} onClick={() => handleEdit(party)} className="party-card">
            <div className="card-header">
              <div>
                <h4 className="party-name">{party.name}</h4>
                {party.customerName && <div style={{fontSize:'0.75rem', fontWeight:'600', color:'#2563eb'}}>{party.customerName}</div>}
                <div className="party-address">{party.billingAddress || party.address || 'No Address'}</div>
              </div>
              <span className="gst-badge">{party.gstType?.split(' ')[0] || 'N/A'}</span>
            </div>
            
            <div className="card-body">
              <div className="contact-row">
                <Icons.Phone className="icon-small" size={14} /> 
                <span>{party.phone || '-'}</span>
              </div>
              <div className="contact-row">
                <Icons.FileText className="icon-small" size={14} /> 
                <span>{party.gstin || 'No GSTIN'}</span>
              </div>
            </div>

            <div className="card-footer">
              <div>
                <div className="balance-label">Balance</div>
                <div className={`balance-val ${party.balance > 0 ? 'positive' : party.balance < 0 ? 'negative' : ''}`}>
                  ₹{Math.abs(party.balance || 0).toLocaleString()}
                </div>
              </div>
              <button onClick={(e) => deleteParty(e, party.id)} className="btn-icon">
                <Icons.Trash size={16} />
              </button>
            </div>
          </div>
        ))}

        {filteredParties.length === 0 && (
          <div className="empty-state">
            <Icons.Users size={48} style={{marginBottom:'1rem'}} />
            <p>No customers found.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default PartiesView;