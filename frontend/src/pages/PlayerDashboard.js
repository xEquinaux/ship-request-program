import React, { useState, useEffect } from 'react';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:5000';

function PlayerDashboard({ token, user }) {
  const [shipName, setShipName] = useState('');
  const [shipId, setShipId] = useState('');
  const [modules, setModules] = useState([{ module_id: '', quantity: 1 }]);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('');
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState('');

  useEffect(() => {
    fetchMyRequests();
  }, []);

  const fetchMyRequests = async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/ships/my-requests`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setRequests(response.data.requests || []);
    } catch (err) {
      console.error('Error fetching requests:', err);
      setMessage('Failed to fetch your requests');
      setMessageType('error');
    }
  };

  const handleAddModule = () => {
    setModules([...modules, { module_id: '', quantity: 1 }]);
  };

  const handleRemoveModule = (index) => {
    setModules(modules.filter((_, i) => i !== index));
  };

  const handleModuleChange = (index, field, value) => {
    const newModules = [...modules];
    newModules[index][field] = field === 'quantity' ? parseInt(value) || 1 : value;
    setModules(newModules);
  };

  const handleSubmitRequest = async (e) => {
    e.preventDefault();

    if (!shipName && !shipId) {
      setMessage('Please enter either a ship name or ID');
      setMessageType('error');
      return;
    }

    try {
      setLoading(true);
      const response = await axios.post(
        `${BACKEND_URL}/ships/request`,
        {
          ship_name: shipName || null,
          ship_id: shipId ? parseInt(shipId) : null,
          modules: modules.filter(m => m.module_id)
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setMessage(response.data.message);
      setMessageType('success');
      setShipName('');
      setShipId('');
      setModules([{ module_id: '', quantity: 1 }]);
      
      // Refresh the requests list
      setTimeout(() => {
        fetchMyRequests();
      }, 1000);
    } catch (err) {
      if (err.response?.status === 429) {
        setMessage(`Too many requests. Next request available at: ${new Date(err.response.data.nextRequestTime).toLocaleString()}`);
        setMessageType('warning');
      } else {
        setMessage(err.response?.data?.error || 'Failed to submit request');
        setMessageType('error');
      }
      console.error('Error submitting request:', err);
    } finally {
      setLoading(false);
    }
  };

  const handlePayment = async (requestId) => {
    const request = requests.find(r => r.id === requestId);
    const amount = parseFloat(paymentAmount);

    if (!amount || amount <= 0) {
      setMessage('Please enter a valid payment amount');
      setMessageType('error');
      return;
    }

    try {
      setLoading(true);
      const response = await axios.post(
        `${BACKEND_URL}/ships/request/${requestId}/pay`,
        { amount },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setMessage(response.data.message);
      setMessageType('success');
      setPaymentAmount('');
      setSelectedRequest(null);
      setTimeout(() => fetchMyRequests(), 1000);
    } catch (err) {
      setMessage(err.response?.data?.error || 'Payment failed');
      setMessageType('error');
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      'quote': '#f39c12',
      'awaiting_payment': '#e67e22',
      'manufacturing': '#3498db',
      'delivered': '#27ae60'
    };
    return colors[status] || '#95a5a6';
  };

  const formatISK = (value) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value).replace('$', '') + ' ISK';
  };

  return (
    <main>
      <div className="container">
        <h2>Ship Request Dashboard</h2>
        
        <div className="card">
          <h3>Submit a New Ship Request</h3>
          {message && <div className={`message ${messageType}`}>{message}</div>}
          
          <form onSubmit={handleSubmitRequest}>
            <div className="form-group">
              <label htmlFor="shipName">Ship Name (or leave blank if using ID)</label>
              <input
                id="shipName"
                type="text"
                value={shipName}
                onChange={(e) => setShipName(e.target.value)}
                placeholder="e.g., Rifter, Vexor, Tengu"
              />
            </div>

            <div className="form-group">
              <label htmlFor="shipId">Ship ID (or leave blank if using Name)</label>
              <input
                id="shipId"
                type="number"
                value={shipId}
                onChange={(e) => setShipId(e.target.value)}
                placeholder="e.g., 587"
              />
            </div>

            <div className="form-group">
              <label>Modules (Optional)</label>
              {modules.map((module, index) => (
                <div key={index} style={{ display: 'flex', gap: '10px', marginBottom: '10px', alignItems: 'center' }}>
                  <input
                    type="number"
                    placeholder="Module ID"
                    value={module.module_id}
                    onChange={(e) => handleModuleChange(index, 'module_id', e.target.value)}
                    style={{ flex: 1 }}
                  />
                  <input
                    type="number"
                    placeholder="Quantity"
                    value={module.quantity}
                    onChange={(e) => handleModuleChange(index, 'quantity', e.target.value)}
                    style={{ width: '80px' }}
                    min="1"
                  />
                  {modules.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveModule(index)}
                      style={{ backgroundColor: '#e74c3c', padding: '8px 12px' }}
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
              <button type="button" onClick={handleAddModule} style={{ marginTop: '10px' }}>
                Add Module
              </button>
            </div>

            <div className="form-group">
              <label>Your Corporation</label>
              <input
                type="text"
                value={user.corporation_name}
                disabled
                style={{ opacity: 0.6 }}
              />
            </div>

            <button type="submit" disabled={loading}>
              {loading ? 'Submitting...' : 'Submit Ship Request Quote'}
            </button>
          </form>

          <p style={{ fontSize: '12px', color: '#a0b0d0', marginTop: '15px' }}>
            ⚠️ Note: You can only submit a ship request once every 4 hours. A quote will be generated with pricing information.
          </p>
        </div>

        <h3 style={{ marginTop: '40px' }}>Your Ship Requests</h3>
        {requests.length === 0 ? (
          <div className="card">
            <p style={{ color: '#a0b0d0' }}>You haven't submitted any ship requests yet.</p>
          </div>
        ) : (
          <div>
            {requests.map((req) => (
              <div key={req.id} className="card">
                <div className="card-header">
                  <div>
                    <h3 style={{ margin: '0 0 8px 0', fontSize: '18px' }}>
                      {req.ship_name || `Ship ID: ${req.ship_id}`}
                    </h3>
                    <div style={{ fontSize: '12px', color: '#a0b0d0', marginBottom: '10px' }}>
                      <div>Submitted: {new Date(req.created_at).toLocaleDateString()}</div>
                    </div>
                  </div>
                  <span className="status-badge" style={{ backgroundColor: getStatusColor(req.status) }}>
                    {req.status.replace('_', ' ')}
                  </span>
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
                      <div style={{ color: '#27ae60', fontWeight: 'bold', fontSize: '16px' }}>{formatISK(req.total_cost)}</div>
                    </div>
                    <div>
                      <span style={{ color: '#a0b0d0' }}>Payment Required (80%):</span>
                      <div style={{ color: '#e67e22', fontWeight: 'bold', fontSize: '16px' }}>{formatISK(req.payment_required)}</div>
                    </div>
                    {req.payment_received > 0 && (
                      <div>
                        <span style={{ color: '#a0b0d0' }}>Payment Received:</span>
                        <div style={{ color: '#27ae60', fontWeight: 'bold' }}>{formatISK(req.payment_received)}</div>
                      </div>
                    )}
                    {req.payment_status !== 'paid' && req.payment_received > 0 && (
                      <div>
                        <span style={{ color: '#a0b0d0' }}>Remaining:</span>
                        <div style={{ color: '#f39c12', fontWeight: 'bold' }}>
                          {formatISK(req.payment_required - req.payment_received)}
                        </div>
                      </div>
                    )}
                  </div>

                  {req.admin_notes && (
                    <div style={{ marginTop: '15px' }}>
                      <strong style={{ color: '#4a90e2' }}>Admin Notes:</strong>
                      <p style={{ color: '#a0b0d0', marginTop: '5px' }}>{req.admin_notes}</p>
                    </div>
                  )}
                </div>

                {req.status === 'awaiting_payment' && req.payment_status !== 'paid' && (
                  <div style={{ backgroundColor: '#1a1f3a', padding: '15px', borderRadius: '4px', marginBottom: '15px' }}>
                    <h4 style={{ color: '#e67e22', marginBottom: '10px' }}>⚠️ Payment Required</h4>
                    <p style={{ color: '#a0b0d0', marginBottom: '15px' }}>
                      The admin has approved your quote. Please pay the required amount to start production.
                    </p>
                    {selectedRequest === req.id ? (
                      <div>
                        <input
                          type="number"
                          placeholder="Payment amount in ISK"
                          value={paymentAmount}
                          onChange={(e) => setPaymentAmount(e.target.value)}
                          style={{ marginBottom: '10px' }}
                        />
                        <div style={{ display: 'flex', gap: '10px' }}>
                          <button
                            onClick={() => handlePayment(req.id)}
                            disabled={loading}
                          >
                            {loading ? 'Processing...' : 'Confirm Payment'}
                          </button>
                          <button
                            onClick={() => setSelectedRequest(null)}
                            style={{ backgroundColor: '#666' }}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button onClick={() => setSelectedRequest(req.id)}>
                        Pay {formatISK(req.payment_required - (req.payment_received || 0))}
                      </button>
                    )}
                  </div>
                )}

                {req.payment_status === 'paid' && req.status === 'manufacturing' && (
                  <div style={{ backgroundColor: '#0f2e0f', padding: '15px', borderRadius: '4px', color: '#27ae60' }}>
                    ✓ Payment received! Your ship is in production.
                  </div>
                )}

                {req.status === 'delivered' && (
                  <div style={{ backgroundColor: '#0f2e0f', padding: '15px', borderRadius: '4px', color: '#27ae60' }}>
                    ✓ Your ship has been delivered! Thank you for your business.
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

export default PlayerDashboard;
