import React, { useRef, useState, useEffect } from 'react';
import { Pencil } from 'lucide-react';
import type { BusinessProfile } from '../types';
import { Icons } from '../constants';
import './Profile.css';
import { API_URL } from '../config';
interface ProfileViewProps {
  profile: BusinessProfile;
  onUpdate: (profile: BusinessProfile) => void;
}

const ProfileView: React.FC<ProfileViewProps> = ({ profile, onUpdate }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  // Helper: Fetch latest data
  const fetchProfile = async () => {
    const token = localStorage.getItem('auth_token');
    if (!token) return;

    try {
      const res = await fetch(`${API_URL}/api/profile`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (res.ok) {
        const data = await res.json();
        if (data && data.id) {
          onUpdate({ ...profile, ...data });
        }
      }
    } catch (err) {
      console.error("Failed to load profile", err);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const handleChange = (field: keyof BusinessProfile, value: any) => {
    onUpdate({ ...profile, [field]: value });
  };

  const handleBankChange = (field: keyof BusinessProfile['bankDetails'], value: string) => {
    onUpdate({
      ...profile,
      bankDetails: {
        ...profile.bankDetails,
        [field]: value
      }
    });
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        handleChange('logo', reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const removeLogo = () => {
    setSelectedFile(null);
    handleChange('logo', undefined);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCancel = () => {
    setIsEditing(false);
    setSelectedFile(null);
    setStatusMsg('');
    fetchProfile(); // Revert changes
  };

  const handleSave = async () => {
    setIsLoading(true);
    setStatusMsg('');
    const token = localStorage.getItem('auth_token');

    try {
      const formData = new FormData();
      Object.keys(profile).forEach(key => {
        if (key === 'bankDetails') {
          formData.append('bankDetails', JSON.stringify(profile.bankDetails));
        } else if (key !== 'logo') {
          // @ts-ignore
          formData.append(key, profile[key] || '');
        }
      });

      if (selectedFile) {
        formData.append('logo', selectedFile);
      }

      const res = await fetch('${API_URL}/api/profile', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });

      if (!res.ok) throw new Error('Failed to save');
      
      const savedData = await res.json();
      onUpdate(savedData); 
      setStatusMsg('Profile saved successfully!');
      setSelectedFile(null);
      setIsEditing(false);
      
    } catch (err) {
      console.error(err);
      setStatusMsg('Error saving profile.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="profile-wrapper">
      
      {/* 1. Header with Edit Action */}
      <div className="profile-header">
        <h3 className="profile-title">Settings</h3>
        <div className="action-buttons">
          {statusMsg && <span className={`status-text ${statusMsg.includes('Error') ? 'error' : 'success'}`}>{statusMsg}</span>}
          
          {!isEditing ? (
            <button onClick={() => setIsEditing(true)} className="btn btn-edit">
              <Pencil size={16} /> Edit Profile
            </button>
          ) : (
            <>
              <button onClick={handleCancel} className="btn btn-secondary">Cancel</button>
              <button onClick={handleSave} disabled={isLoading} className="btn btn-primary">
                {isLoading && <div className="spinner"></div>}
                {isLoading ? 'Saving...' : 'Save Changes'}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="main-card">
        {/* 2. Banner Section */}
        <div className="banner">
          <div className="banner-content">
            <h2>Business Profile</h2>
            <p>Manage your company details and branding.</p>
          </div>
          <div className="banner-logo">
            {profile.logo ? (
              <>
                <img src={profile.logo} alt="Logo" className="banner-logo-img" />
                {isEditing && (
                  <button onClick={removeLogo} className="banner-remove-btn">
                    <Icons.Close size={14} />
                  </button>
                )}
              </>
            ) : (
              <Icons.Profile color="rgba(255,255,255,0.6)" size={32} />
            )}
          </div>
        </div>

        <div className="card-body">
          
          {/* 3. Branding Section */}
          <section>
            <div className="section-title">
              <span className="line left"></span> Branding <span className="line right"></span>
            </div>
            <div className="branding-row">
              <div className="upload-box">
                {profile.logo ? (
                  <img src={profile.logo} alt="Business Logo" className="upload-img" />
                ) : (
                  <div style={{ textAlign: 'center', color: '#94a3b8' }}>
                    <Icons.Plus size={24} />
                    <div style={{ fontSize: '10px', fontWeight: 'bold' }}>NO LOGO</div>
                  </div>
                )}
              </div>
              <div className="upload-info">
                <h4>Company Logo</h4>
                <p>Upload a square image (PNG/JPG) for your invoices.</p>
                <input type="file" ref={fileInputRef} onChange={handleLogoUpload} accept="image/*" hidden />
                {isEditing && (
                  <button onClick={() => fileInputRef.current?.click()} className="btn btn-primary">
                    {profile.logo ? 'Change Logo' : 'Upload Logo'}
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* 4. Identity Section */}
          <section>
            <div className="section-title">
              <span className="line left"></span> Identity <span className="line right"></span>
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Company Legal Name</label>
                <input className="form-input input-bold" value={profile.companyName} onChange={e => handleChange('companyName', e.target.value)} disabled={!isEditing} />
              </div>
              <div className="form-group">
                <label className="form-label">Tagline / Specialization</label>
                <input className="form-input" value={profile.tagline} onChange={e => handleChange('tagline', e.target.value)} disabled={!isEditing} />
              </div>
              <div className="form-group">
                <label className="form-label">GSTIN</label>
                <input className="form-input input-mono" value={profile.gstin} onChange={e => handleChange('gstin', e.target.value)} disabled={!isEditing} />
              </div>
              <div className="form-group">
                <label className="form-label">CIN / PAN</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <input className="form-input input-mono" placeholder="CIN" value={profile.cin || ''} onChange={e => handleChange('cin', e.target.value)} disabled={!isEditing} />
                  <input className="form-input input-mono" placeholder="PAN" value={profile.pan || ''} onChange={e => handleChange('pan', e.target.value)} disabled={!isEditing} />
                </div>
              </div>
            </div>
          </section>

          {/* 5. Contact Section */}
          <section>
            <div className="section-title">
              <span className="line left"></span> Contact <span className="line right"></span>
            </div>
            <div className="grid-2">
              <div className="form-group grid-span-2">
                <label className="form-label">Registered Address</label>
                <textarea rows={2} className="form-input input-textarea" value={profile.address} onChange={e => handleChange('address', e.target.value)} disabled={!isEditing} />
              </div>
              <div className="form-group">
                <label className="form-label">City</label>
                <input className="form-input" value={profile.city} onChange={e => handleChange('city', e.target.value)} disabled={!isEditing} />
              </div>
              <div className="form-group">
                <label className="form-label">State</label>
                <input className="form-input" value={profile.state} onChange={e => handleChange('state', e.target.value)} disabled={!isEditing} />
              </div>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input className="form-input" value={profile.email} onChange={e => handleChange('email', e.target.value)} disabled={!isEditing} />
              </div>
              <div className="form-group">
                <label className="form-label">Phone</label>
                <input className="form-input" value={profile.phone} onChange={e => handleChange('phone', e.target.value)} disabled={!isEditing} />
              </div>
            </div>
          </section>

          {/* 6. Bank Section */}
          <section>
            <div className="section-title">
              <span className="line left"></span> Financial <span className="line right"></span>
            </div>
            <div className="branding-row">
              <div style={{ width: '100%' }} className="grid-2">
                <div className="form-group">
                  <label className="form-label">Bank Name</label>
                  <input className="form-input" value={profile.bankDetails.bankName} onChange={e => handleBankChange('bankName', e.target.value)} disabled={!isEditing} />
                </div>
                <div className="form-group">
                  <label className="form-label">Account Number</label>
                  <input className="form-input input-bold" value={profile.bankDetails.accountNo} onChange={e => handleBankChange('accountNo', e.target.value)} disabled={!isEditing} />
                </div>
                <div className="form-group">
                  <label className="form-label">IFSC Code</label>
                  <input className="form-input input-mono" value={profile.bankDetails.ifscCode} onChange={e => handleBankChange('ifscCode', e.target.value)} disabled={!isEditing} />
                </div>
                <div className="form-group">
                  <label className="form-label">Branch Name</label>
                  <input className="form-input" value={profile.bankDetails.branch} onChange={e => handleBankChange('branch', e.target.value)} disabled={!isEditing} />
                </div>
              </div>
            </div>
          </section>

        </div>
      </div>
    </div>
  );
};

export default ProfileView;