import React, { useState, useEffect } from 'react';
import useWeb3, { fetchBnbPrice } from '../hooks/useWeb3'; 
import { ethers } from 'ethers';
import Link from 'next/link';

const API_BASE_URL = 'http://localhost:3001';
const RECEIVER_WALLET = '0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B'; // TEST ALICI ADRESİ

// --- Bağımsız Bileşenler ---

const Header = () => (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '15px 0', borderBottom: '2px solid #3f51b5' }}>
        <h1 className="header-title" style={{ margin: 0, fontSize: '24px' }}>EQosChain</h1>
        <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
            <Link href="/" style={{ textDecoration: 'none', color: '#333', fontSize: '14px' }}>Walletverse</Link>
            <Link href="/presale" style={{ textDecoration: 'none', color: '#333', fontSize: '14px' }}>EQOS Coin Presale</Link>
        </div>
    </div>
);

const FollowButton = ({ followerAddress, targetAddress, onSuccess }) => {
    const handleFollow = async () => {
        try {
            const response = await fetch(`${API_BASE_URL}/api/wallet/follow`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ followerAddress, targetAddress })
            });
            const data = await response.json();
            if (response.ok) {
                alert(`SUCCESS: ${data.message} 🎉`);
                onSuccess(); 
            } else {
                alert(`ERROR: ${data.message}`);
            }
        } catch (error) {
            alert("API connection error.");
        }
    };
    return <button onClick={handleFollow} className="btn-follow">Follow (+1 EQOS)</button>;
};


// --- Ana Bileşen ---

const Home = () => {
    const { connectWallet, address, isConnected, profile, fetchProfile, proWallets, allProfiles, fetchAllData } = useWeb3();
    const [activeTab, setActiveTab] = useState('My Profile');
    
    // Düzeltilmiş handlePayment fonksiyonu
    const handlePayment = async (type, amountUSD, senderAddress, targetAddress) => {
        if (!senderAddress || amountUSD < 1) return alert(`Minimum amount is $1.00.`);

        try {
            const bnbPrice = await fetchBnbPrice(); 
            const bnbAmount = amountUSD / bnbPrice; 
            const provider = new ethers.BrowserProvider(window.ethereum);
            const signer = await provider.getSigner();

            const tx = await signer.sendTransaction({
                to: targetAddress, 
                value: ethers.parseEther(bnbAmount.toFixed(8)), 
            });

            alert(`Transaction sent for $${amountUSD.toFixed(2)}. Waiting confirmation...`);
            await tx.wait(); 

            // Backend'e ödeme izini gönder
            const endpoint = type === 'Boost' ? 'boost' : 'donate';
            const response = await fetch(`${API_BASE_URL}/api/wallet/${endpoint}/track`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    usdAmount: amountUSD,
                    donorAddress: senderAddress, 
                    targetAddress: targetAddress 
                })
            });
            
            if (!response.ok) {
                const errorData = await response.json();
                alert(`Backend Error: ${errorData.message}`);
                return false; 
            }

            alert(`${type} successful! Tracked by Backend. 🚀`);
            return true;

        } catch (error) {
            console.error("Payment Error:", error);
            alert(`Payment Failed: User cancelled or transaction error.`);
            return false;
        }
    };
    
    // --- Alt Sekme Bileşenleri ---

    const ProfilesTab = () => {
        const [modalTarget, setModalTarget] = useState(null); 
        const [modalType, setModalType] = useState(null); 
        const [modalAmount, setModalAmount] = useState(1.00); 

        const handleAction = async (targetProfileAddress) => {
            if (modalAmount < 1) {
                alert("Lütfen geçerli bir miktar girin (Min $1).");
                return;
            }

            const success = await handlePayment(modalType, modalAmount, address, targetProfileAddress);

            if (success) {
                fetchProfile(address);
                fetchAllData(address);
                setModalTarget(null);
                setModalType(null);
                setModalAmount(1.00);
            }
        };

        const PaymentModal = () => (
            <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
                <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '5px', width: '300px' }}>
                    <h4 style={{ borderBottom: '1px solid #ddd', paddingBottom: '10px' }}>{modalType} ${modalAmount.toFixed(2)} USD</h4>
                    
                    <input
                        type="number"
                        value={modalAmount}
                        onChange={(e) => setModalAmount(parseFloat(e.target.value))}
                        placeholder="USD Amount (Min 1)"
                        min="1"
                        step="0.5"
                        style={{ width: '100%', padding: '8px', marginBottom: '10px', fontSize: '14px' }}
                    />
                    
                    <button onClick={() => handleAction(modalTarget)} className={modalType === 'Boost' ? 'btn-boost' : 'btn-donate'} style={{ width: '100%', marginBottom: '10px' }}>
                        Confirm Payment (${modalAmount.toFixed(2)} USD)
                    </button>
                    <button onClick={() => setModalTarget(null)} style={{ backgroundColor: '#ccc', color: '#333', width: '100%' }}>
                        Cancel
                    </button>
                </div>
            </div>
        );

        return (
            <div style={{ marginTop: '20px' }}>
                {modalTarget && <PaymentModal />}

                <h3 style={{ borderBottom: '1px solid #ddd', paddingBottom: '10px', fontSize: '18px' }}>Profiles (All Registered Wallets)</h3>
                {allProfiles.length === 0 ? <p>No other profiles found yet...</p> : allProfiles.map(p => (
                    <div key={p._id} className="profile-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <img src={p.profilePictureURL || 'placeholder.png'} alt="PFP" style={{ width: '30px', height: '30px', borderRadius: '50%' }} />
                            <span style={{ fontSize: '13px', fontWeight: 600 }}>{p._id.slice(0, 10)}... | <span style={{ color: '#3f51b5' }}>{p.followers ? p.followers.length : 0} Followers</span></span>
                        </div>
                        <div>
                            {profile?.following?.includes(p._id) ? (
                                <span style={{ color: 'green', marginRight: '10px', fontSize: '12px' }}>✅ Following</span>
                            ) : (
                                <FollowButton 
                                    followerAddress={address} 
                                    targetAddress={p._id} 
                                    onSuccess={() => { fetchProfile(address); fetchAllData(address); }} 
                                />
                            )}
                            {p._id !== address && (
                                <button onClick={() => { setModalTarget(p._id); setModalType('Donate'); setModalAmount(1.00); }} className="btn-donate" style={{ marginLeft: '10px' }}>Donate</button>
                            )}
                            
                            <button onClick={() => { setModalTarget(p._id); setModalType('Boost'); setModalAmount(5.00); }} className="btn-boost" style={{ marginLeft: '10px' }}>Boost</button>
                        </div>
                    </div>
                ))}
            </div>
        );
    };

    const MyProfileTab = () => {
        const [boostAmount, setBoostAmount] = useState(5.00); 

        const handleSelfBoost = async () => {
            if (boostAmount < 1) {
                alert("Minimum boost amount is $1.00.");
                return;
            }
            const success = await handlePayment('Boost', boostAmount, address, address);

            if (success) {
                alert(`Profile boosted successfully for $${boostAmount.toFixed(2)} USD!`);
                fetchProfile(address); 
            }
        };


        return (
            <div style={{ marginTop: '20px' }}>
                <h3 style={{ borderBottom: '1px solid #ddd', paddingBottom: '10px', fontSize: '18px' }}>My Profile Panel</h3>
                {profile ? (
                    <div className="profile-card" style={{ fontSize: '14px', padding: '20px' }}>
                        
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginBottom: '15px', borderBottom: '1px solid #eee', paddingBottom: '10px' }}>
                             <img src={profile.profilePictureURL || 'placeholder.png'} alt="PFP" style={{ width: '50px', height: '50px', borderRadius: '50%' }} />
                            <div>
                                <p style={{ margin: 0 }}><strong>Wallet Address:</strong> {address.slice(0, 10)}...{address.slice(-4)}</p>
                                <p style={{ margin: 0, color: profile.boostEndTime > new Date() ? 'red' : '#888' }}>
                                    **Boost Status:** {profile.boostEndTime > new Date() ? `ACTIVE (Expires ${new Date(profile.boostEndTime).toLocaleString()})` : 'Inactive'}
                                </p>
                            </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                            <p><strong>EQOS Points:</strong> <span style={{ color: '#4caf50', fontWeight: 700 }}>{profile.eqosPoints}</span></p>
                            <p><strong>EQOS Coin (Presale):</strong> {profile.eqosCoinAmount}</p>
                            <p><strong>Followers:</strong> {profile.followers.length}</p>
                            <p><strong>Following:</strong> {profile.following.length}</p>
                            <p><strong>Referral Code:</strong> <span style={{ color: '#3f51b5', fontWeight: 700 }}>{profile.referralCode}</span></p>
                            <p><strong>Referral Count:</strong> {profile.referralCount}</p>
                        </div>
                        
                        <div style={{ marginTop: '25px', borderTop: '1px solid #ddd', paddingTop: '15px' }}>
                            <h4>🔥 Boost My Profile (Minimum $1)</h4>
                            <input
                                type="number"
                                placeholder="USD Amount to Boost (Min 1)"
                                value={boostAmount}
                                onChange={(e) => setBoostAmount(parseFloat(e.target.value) || 0)}
                                min="1"
                                step="0.5"
                                style={{ width: '200px', padding: '8px', marginRight: '10px', fontSize: '14px' }}
                            />
                            <button onClick={handleSelfBoost} className="btn-boost" style={{ padding: '8px 15px' }}>
                                Boost (${boostAmount.toFixed(2)} USD)
                            </button>
                        </div>
                    </div>
                ) : (<p>Loading profile data...</p>)}
            </div>
        );
    };

    const ProWalletTab = () => (
        <div style={{ marginTop: '20px' }}>
            <h3 style={{ borderBottom: '1px solid #ddd', paddingBottom: '10px', fontSize: '18px' }}>⭐ ProWallet (Top 10 Recipients)</h3>
            <p style={{ fontSize: '12px', color: '#888' }}>
                Top 10 Wallets ranked by total USD received from Boost and Donate.
            </p>
            <div style={{ fontSize: '14px' }}>
                {proWallets.map((w, index) => (
                    <div key={w._id} className={index < 3 ? 'profile-card prowallet-rank' : 'profile-card'} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ fontWeight: w._id === address ? 'bold' : 'normal', fontSize: '14px' }}>
                            <span style={{ color: '#ff9800', marginRight: '5px' }}>#{index + 1}</span>: {w._id.slice(0, 15)}...{w._id.slice(-4)} 
                            {w._id === address && <span style={{ color: '#3f51b5', marginLeft: '5px' }}> (YOU)</span>}
                        </div>
                        {w._id === address ? (
                            <span style={{ color: 'green', fontWeight: 700 }}>Total Received: ${w.totalReceived.toFixed(2)} USD</span>
                        ) : (
                            <span style={{ color: '#888', fontStyle: 'italic' }}>Total Received: Hidden</span>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
    
    // ... (Yönlendirme ve renderTab aynı) ...

    useEffect(() => {
        if (!isConnected && window.location.search.includes('ref=')) {
            const params = new URLSearchParams(window.location.search);
            const refCode = params.get('ref');
            if (refCode) {
                connectWallet(refCode);
            }
        }
    }, [isConnected, connectWallet]);


    const renderTab = () => {
        if (!profile) return <p>Loading data...</p>;
        
        switch (activeTab) {
            case 'Profiles':
                return <ProfilesTab />;
            case 'ProWallet':
                return <ProWalletTab />;
            case 'My Profile':
            default:
                return <MyProfileTab />;
        }
    };
    
    if (!isConnected) {
        return (
            <div className="container" style={{ textAlign: 'center' }}>
                <Header />
                <h2 style={{ marginTop: '50px' }}>Welcome to Walletverse</h2>
                <p style={{ fontSize: '14px' }}>Please connect your wallet to access profiles, boosting, and presale features.</p>
                <button onClick={() => connectWallet()} className="btn-primary" style={{ padding: '10px 20px', fontSize: '16px' }}>
                    Connect Wallet (BSC Network) 🔗
                </button>
            </div>
        );
    }

    return (
        <div className="container">
            <Header />
            
            <div style={{ marginTop: '20px', borderBottom: '1px solid #ccc', display: 'flex' }}>
                {['My Profile', 'Profiles', 'ProWallet'].map(tab => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`tab-button ${activeTab === tab ? 'active' : ''}`}
                    >
                        {tab}
                    </button>
                ))}
            </div>

            {renderTab()}

        </div>
    );
};

export default Home;