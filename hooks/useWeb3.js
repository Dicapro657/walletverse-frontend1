import { useState, useEffect, useCallback } from 'react';
import { ethers } from 'ethers'; 

const API_BASE_URL = 'http://localhost:3001';

// BNB fiyatını Hook'tan bağımsız olarak dışa aktarıyoruz (Hook kuralı ihlali olmaması için)
export const fetchBnbPrice = async () => 300; // $300 USD = 1 BNB (Mock Data)

const useWeb3 = () => {
    const [address, setAddress] = useState(null);
    const [isConnected, setIsConnected] = useState(false);
    const [profile, setProfile] = useState(null);
    const [proWallets, setProWallets] = useState([]);
    const [allProfiles, setAllProfiles] = useState([]); 

    const fetchProfile = useCallback(async (walletAddress) => {
        if (!walletAddress) return;
        try {
            const response = await fetch(`${API_BASE_URL}/api/profile/${walletAddress}`);
            if (response.ok) {
                const data = await response.json();
                setProfile(data.wallet);
            }
        } catch (error) {
            console.error("Profile fetch error:", error);
        }
    }, []);

    const fetchAllData = useCallback(async (currentAddress) => {
        try {
            const proResponse = await fetch(`${API_BASE_URL}/api/prowallet`);
            if (proResponse.ok) {
                const data = await proResponse.json();
                setProWallets(data.proWallets);
            }
            
            const profilesResponse = await fetch(`${API_BASE_URL}/api/profiles`);
            if (profilesResponse.ok) {
                const data = await profilesResponse.json();
                // Kendi cüzdanını profil listesinden filtrele
                setAllProfiles(data.profiles.filter(p => p._id !== currentAddress)); 
            }

        } catch (error) {
            console.error("Data fetching error:", error);
        }
    }, []); 

    const connectWallet = useCallback(async (referrerCode = null) => {
        if (typeof window.ethereum !== 'undefined') {
            try {
                const provider = new ethers.BrowserProvider(window.ethereum);
                const accounts = await provider.send("eth_requestAccounts", []);
                const currentAddress = accounts[0];
                
                setAddress(currentAddress);
                setIsConnected(true);
                
                const authResponse = await fetch(`${API_BASE_URL}/api/auth/login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ walletAddress: currentAddress, referrerCode: referrerCode })
                });

                if (authResponse.ok) {
                    await fetchProfile(currentAddress);
                    await fetchAllData(currentAddress); 
                }

            } catch (error) {
                console.error("Wallet connection failed:", error);
            }
        } else {
            alert("Please install a Web3 wallet extension.");
        }
    }, [fetchProfile, fetchAllData]);

    useEffect(() => {
        if (address) {
            fetchAllData(address); 
        }
        
        if (window.ethereum) {
            const handleAccountsChanged = (accounts) => {
                if (accounts.length > 0) {
                    setAddress(accounts[0]);
                    fetchProfile(accounts[0]);
                    fetchAllData(accounts[0]);
                } else {
                    setAddress(null);
                    setIsConnected(false);
                    setProfile(null);
                }
            };
            window.ethereum.on('accountsChanged', handleAccountsChanged);
            return () => {
                window.ethereum.removeListener('accountsChanged', handleAccountsChanged);
            };
        }

    }, [address, fetchAllData, fetchProfile]);

    return { 
        connectWallet, 
        address, 
        isConnected, 
        profile, 
        fetchProfile, 
        proWallets,
        allProfiles
    };
};

export default useWeb3;