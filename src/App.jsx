import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import {
    WalletModalProvider,
    WalletDisconnectButton,
    WalletMultiButton
} from '@solana/wallet-adapter-react-ui';
import '@solana/wallet-adapter-react-ui/styles.css';
import './App.css'
import { TokenLaunchpad } from './components/TokenLaunchpad'

function App() {
  return (
    //we are wrapping the <TokenLaunchpad> component in multiple libraries
    <ConnectionProvider endpoint='https://api.devnet.solana.com'> {/*defines the network*/}
    <WalletProvider wallets={[]} autoConnect > {/*defines the wallet standard: currently selecting default one*/}
    <WalletModalProvider>  {/*PROVIDES  a modal interface*/}

    <div style={{ display: 'flex', justifyContent: 'space-between', padding: 20}}>
                <WalletMultiButton /> {/*using the predefined buttons in the application */}
                <WalletDisconnectButton /> {/*One for the connecting and one for disconnecting */}
              </div>


    <TokenLaunchpad></TokenLaunchpad>



    </WalletModalProvider>
    </WalletProvider>
    </ConnectionProvider>
  )
}

export default App
