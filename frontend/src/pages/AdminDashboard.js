import React, { useState, useEffect } from 'react';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:5000';

function AdminDashboard({ token, user }) {
  const [requests, setRequests] = useState([]);
  const [corporations, setCorporations] = useState([]);
  const [selectedCorp, setSelectedCorp] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editStatus, setEditStatus] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [approvingId, setApprovingId] = useState(null);
  const [approvalNotes, setApprovalNotes] = useState('');
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('');

  useEffect(() => {
    fetchRequests();
    fetchCorporations();
  }, []);

  const fetchCorporations = async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/ships/admin/corporations`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setCorporations(response.data.corporations || []);
    } catch (err) {
      console.error('Error fetching corporations:', err);
    }
  };

  const fetchRequests = async (corpId = null, status = null) => {
    try {
      let url = `${BACKEND_URL}/ships/admin/all`;
      const params = [];
      if (corpId) params.push(`corporation_id=${corpId}`);
      if (status) params.push(`status=${status}`);
      if (params.length > 0) url += `?${params.join('&')}`;

      const response = await axios.get(url, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setRequests(response.data.requests || []);
    } catch (err) {
      console.error('Error fetching requests:', err);
      setMessage('Failed to fetch ship requests');
      setMessageType('error');
    }
  };

  const handleCorporationFilter = (corpId) => {
    setSelectedCorp(corpId);
    fetchRequests(corpId || null, statusFilter || null);
  };

  const handleStatusFilter = (status) => {
    setStatusFilter(status);
    fetchRequests(selectedCorp || null, status || null);
  };

  const handleApproveQuote = async (requestId) => {
    try {
      await axios.put(
        `${BACKEND_URL}/ships/admin/request/${requestId}/approve`,
        { admin_notes: approvalNotes },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setMessage('Quote approved. Player can now pay.');
      setMessageType('success');
      setApprovingId(null);
      setApprovalNotes('');
      fetchRequests(selectedCorp || null, statusFilter || null);
    } catch (err) {
      setMessage(err.response?.data?.error || 'Failed to approve quote');
      setMessageType('error');
    }
  };

  const handleStatusChange = async (requestId) => {
    try {
      await axios.put(
        `${BACKEND_URL}/ships/admin/request/${requestId}`,
        { status: editStatus, admin_notes: editNotes },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setMessage('Ship request updated successfully');
      setMessageType('success');
      setEditingId(null);
      fetchRequests(selectedCorp || null, statusFilter || null);
    } catch (err) {
      setMessage('Failed to update request');
      setMessageType('error');
    }
  };

  const handleEdit = (req) => {
    setEditingId(req.id);
    setEditStatus(req.status);
    setEditNotes(req.admin_notes || '');
  };

  const getStats = () => {
    const stats = {
      total: requests.length,
      quotes: requests.filter(r => r.status === 'quote').length,
      awaitingPayment: requests.filter(r => r.status === 'awaiting_payment').length,
      manufacturing: requests.filter(r => r.status === 'manufacturing').length,
      delivered: requests.filter(r => r.status === 'delivered').length,
      totalRevenue: requests.reduce((sum, r) => sum + (r.payment_received || 0), 0)
    };
    return stats;
  };

  const formatISK = (value) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value).replace('$', '') + ' ISK';
  };

  const stats = getStats();
  const statuses = ['quote', 'awaiting_payment', 'manufacturing', 'delivered'];

  return (
    <main>
      <div className="container">
        <h2>Admin Dashboard - Ship Requests Management</h2>

        {message && <div className={`message ${messageType}`}>{message}</div>}

        <div className="card" style={{ marginBottom: '30px' }}>
          <h3>Dashboard Statistics</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '15px' }}>
            <div style={{ backgroundColor: '#1a1f3a', padding: '15px', borderRadius: '4px', borderLeft: '4px solid #4a90e2' }}>
              <div style={{ color: '#a0b0d0', fontSize: '12px' }}>Total Requests</div>
              <div style={{ color: '#4a90e2', fontSize: '24px', fontWeight: 'bold' }}>{stats.total}</div>
            </div>
            <div style={{ backgroundColor: '#1a1f3a', padding: '15px', borderRadius: '4px', borderLeft: '4px solid #f39c12' }}>
              <div style={{ color: '#a0b0d0', fontSize: '12px' }}>Pending Quotes</div>
              <div style={{ color: '#f39c12', fontSize: '24px', fontWeight: 'bold' }}>{stats.quotes}</div>
            </div>
            <div style={{ backgroundColor: '#1a1f3a', padding: '15px', borderRadius: '4px', borderLeft: '4px solid #e67e22' }}>
              <div style={{ color: '#a0b0d0', fontSize: '12px' }}>Awaiting Payment</div>
              <div style={{ color: '#e67e22', fontSize: '24px', fontWeight: 'bold' }}>{stats.awaitingPayment}</div>
            </div>
            <div style={{ backgroundColor: '#1a1f3a', padding: '15px', borderRadius: '4px', borderLeft: '4px solid #3498db' }}>
              <div style={{ color: '#a0b0d0', fontSize: '12px' }}>Manufacturing</div>
              <div style={{ color: '#3498db', fontSize: '24px', fontWeight: 'bold' }}>{stats.manufacturing}</div>
            </div>
            <div style={{ backgroundColor: '#1a1f3a', padding: '15px', borderRadius: '4px', borderLeft: '4px solid #27ae60' }}>
              <div style={{ color: '#a0b0d0', fontSize: '12px' }}>Delivered</div>
              <div style={{ color: '#27ae60', fontSize: '24px', fontWeight: 'bold' }}>{stats.delivered}</div>
            </div>
            <div style={{ backgroundColor: '#1a1f3a', padding: '15px', borderRadius: '4px', borderLeft: '4px solid #9b59b6' }}>
              <div style={{ color: '#a0b0d0', fontSize: '12px' }}>Revenue Received</div>
              <div style={{ color: '#9b59b6', fontSize: '18px', fontWeight: 'bold' }}>{formatISK(stats.totalRevenue)}</div>
            </div>
          </div>
        </div>

        <div className="card" style={{ marginBottom: '30px' }}>
          <h3>Filters</h3>
          <div style={{ marginBottom: '15px' }}>
            <label style={{ display: 'block', marginBottom: '10px', color: '#a0b0d0' }}>Filter by Corporation:</label>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button
                onClick={() => handleCorporationFilter(null)}
                style={{
                  backgroundColor: !selectedCorp ? '#2e5cc8' : '#4a90e2'
                }}
              >
                All Corporations
              </button>
              {corporations.map(corp => (
                <button
                  key={corp.corporation_id}
                  onClick={() => handleCorporationFilter(corp.corporation_id)}
                  style={{
                    backgroundColor: selectedCorp === corp.corporation_id ? '#2e5cc8' : '#4a90e2'
                  }}
                >
                  {corp.corporation_name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '10px', color: '#a0b0d0' }}>Filter by Status:</label>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button
                onClick={() => handleStatusFilter(null)}
                style={{
                  backgroundColor: !statusFilter ? '#2e5cc8' : '#4a90e2'
                }}
              >
                All Statuses
              </button>
              {statuses.map(status => (
                <button
                  key={status}
                  onClick={() => handleStatusFilter(status)}
                  style={{
                    backgroundColor: statusFilter === status ? '#2e5cc8' : '#4a90e2'
                  }}
                >
                  {status.replace(/_/g, ' ')}
                </button>
              ))}
            </div>
          </div>
        </div>

        <h3>Ship Requests</h3>
        {requests.length === 0 ? (
          <div className="card">
            <p style={{ color: '#a0b0d0' }}>No ship requests found.</p>
          </div>
        ) : (
          <div>
            {requests.map(req => (
              <div key={req.id} className="card">
                <div className="card-header">
                  <div style={{ flex: 1 }}>
                    <h3 style={{ margin: '0 0 8px 0', fontSize: '18px' }}>
                      {req.ship_name || `Ship ID: ${req.ship_id}`}
                    </h3>
                    <div style={{ fontSize: '12px', color: '#a0b0d0' }}>
                      <div><strong>Player:</strong> {req.character_name}</div>
                      <div><strong>Corporation:</strong> {req.corporation_name}</div>
                      <div><strong>Submitted:</strong> {new Date(req.created_at).toLocaleString()}</div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="status-badge" style={{
                      backgroundColor: req.status === 'quote' ? '#f39c12' :
                                       req.status === 'awaiting_payment' ? '#e67e22' :
                                       req.status === 'manufacturing' ? '#3498db' :
                                       '#27ae60',
                      marginBottom: '10px'
                    }}>
                      {req.status.replace(/_/g, ' ')}
                    </div>
                    {req.payment_status && (
                      <div className="status-badge" style={{
                        backgroundColor: req.payment_status === 'paid' ? '#27ae60' :
                                         req.payment_status === 'partial' ? '#f39c12' :
                                         '#666',
                        fontSize: '11px'
                      }}>
                        Payment: {req.payment_status}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ marginBottom: '15px', borderBottom: '1px solid #4a90e2', paddingBottom: '15px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '15px', fontSize: '14px' }}>
                    <div>
                      <span style={{ color: '#a0b0d0' }}>Hull Price:</span>
                      <div style={{ color: '#4a90e2', fontWeight: 'bold' }}>{formatISK(req.hull_price)}</div>
                    </div>
                    {req.modules_price > 0 && (
                      <div>
                        <span style={{ color: '#a0b0d0' }}>Modules Price:</span>
                        <div style={{ color: '#4a90e2', fontWeight: 'bold' }}>{formatISK(req.modules_price)}</div>
                      </div>
                    )}
                    <div>
                      <span style={{ color: '#a0b0d0' }}>Total Cost:</span>
                      <div style={{ color: '#27ae60', fontWeight: 'bold' }}>{formatISK(req.total_cost)}</div>
                    </div>
                    <div>
                      <span style={{ color: '#a0b0d0' }}>Payment Required (80%):</span>
                      <div style={{ color: '#e67e22', fontWeight: 'bold' }}>{formatISK(req.payment_required)}</div>
                    </div>
                    {req.payment_received > 0 && (
                      <div>
                        <span style={{ color: '#a0b0d0' }}>Received:</span>
                        <div style={{ color: '#27ae60', fontWeight: 'bold' }}>{formatISK(req.payment_received)}</div>
                      </div>
                    )}
                    {req.payment_status !== 'paid' && req.payment_required > 0 && (
                      <div>
                        <span style={{ color: '#a0b0d0' }}>Still Owed:</span>
                        <div style={{ color: '#f39c12', fontWeight: 'bold' }}>
                          {formatISK(req.payment_required - (req.payment_received || 0))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {req.status === 'quote' && approvingId !== req.id && (
                  <div style={{ backgroundColor: '#1a2e3a', padding: '15px', borderRadius: '4px', marginBottom: '15px', borderLeft: '4px solid #f39c12' }}>
                    <p style={{ margin: '0 0 10px 0', color: '#f39c12', fontWeight: 'bold' }}>⏳ Awaiting Quote Approval</p>
                    <p style={{ margin: '0 0 15px 0', color: '#a0b0d0', fontSize: '12px' }}>
                      Review the pricing and approve this quote to allow the player to proceed with payment.
                    </p>
                    <button onClick={() => setApprovingId(req.id)}>Approve Quote</button>
                  </div>
                )}

                {approvingId === req.id && (
                  <div style={{ backgroundColor: '#1a1f3a', padding: '15px', borderRadius: '4px', marginBottom: '15px' }}>
                    <div className="form-group">
                      <label htmlFor={`approval-notes-${req.id}`}>Approval Notes (Optional)</label>
                      <textarea
                        id={`approval-notes-${req.id}`}
                        value={approvalNotes}
                        onChange={(e) => setApprovalNotes(e.target.value)}
                        placeholder="Add any notes for the player..."
                        style={{ minHeight: '60px' }}
                      />
                    </div>
                    <div style={{ display: 'flex', gap: '10px' }}>
                      <button onClick={() => handleApproveQuote(req.id)} style={{ backgroundColor: '#27ae60' }}>
                        Confirm Approval
                      </button>
                      <button
                        onClick={() => setApprovingId(null)}
                        style={{ backgroundColor: '#666' }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {editingId === req.id ? (
                  <div style={{ backgroundColor: '#1a1f3a', padding: '15px', borderRadius: '4px' }}>
                    <div className="form-group">
                      <label htmlFor={`status-${req.id}`}>Status</label>
                      <select
                        id={`status-${req.id}`}
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value)}
                      >
                        <option value="awaiting_payment">Awaiting Payment</option>
                        <option value="manufacturing">Manufacturing</option>
                        <option value="delivered">Delivered</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label htmlFor={`notes-${req.id}`}>Admin Notes</label>
                      <textarea
                        id={`notes-${req.id}`}
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        placeholder="Add notes about this request..."
                        style={{ minHeight: '80px' }}
                      />
                    </div>

                    <div style={{ display: 'flex', gap: '10px' }}>
                      <button onClick={() => handleStatusChange(req.id)}>Save</button>
                      <button
                        onClick={() => setEditingId(null)}
                        style={{ backgroundColor: '#666' }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    {req.admin_notes && (
                      <div style={{ marginBottom: '15px' }}>
                        <strong style={{ color: '#4a90e2' }}>Admin Notes:</strong>
                        <p style={{ color: '#a0b0d0', marginTop: '5px' }}>{req.admin_notes}</p>
                      </div>
                    )}
                    {req.status !== 'quote' && (
                      <button onClick={() => handleEdit(req)}>Edit Status & Notes</button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

export default AdminDashboard;
