import { Keypair, SystemProgram, Transaction } from "@solana/web3.js";
// Keypair: To generate new Solana key pairs (for the mint account).
// SystemProgram: For creating and initializing Solana accounts.
// Transaction: To compose and send a transaction.
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
// useConnection: Access the blockchain connection object.
// useWallet: Access wallet information and methods for signing and sending
import { MINT_SIZE, TOKEN_PROGRAM_ID, createInitializeMint2Instruction, createMint, getMinimumBalanceForRentExemptMint } from "@solana/spl-token"

export function TokenLaunchpad() {
    const { connection } = useConnection(); //extracts the blockchain connection and wallet object to be used in the transaction
    const wallet = useWallet();

    async function createToken() {
        const mintKeypair = Keypair.generate(); //generates a new keypair for token 
        const lamports = await getMinimumBalanceForRentExemptMint(connection); //calculates the minimum amount for rent-exempt

        const transaction = new Transaction().add(
            SystemProgram.createAccount({ //creates a new account but using the user's wallet
                fromPubkey: wallet.publicKey,
                newAccountPubkey: mintKeypair.publicKey,
                space: MINT_SIZE,
                lamports,
                programId: TOKEN_PROGRAM_ID,
            }),
            // Initializes the mint with decimal places and assigns it to the wallet for mint authority.
            createInitializeMint2Instruction(mintKeypair.publicKey, 9, wallet.publicKey, wallet.publicKey, TOKEN_PROGRAM_ID)
        );
            
        transaction.feePayer = wallet.publicKey; //wallet is set as fee-payer
        transaction.recentBlockhash = (await connection.getLatestBlockhash()).blockhash; //Sets the blockhash for transaction validity.
        transaction.partialSign(mintKeypair); //Partially signs the transaction with the mint key pair (since it's a new account).

        await wallet.sendTransaction(transaction, connection); //assigning the transaction
        console.log(`Token mint created at ${mintKeypair.publicKey.toBase58()}`);
    }

    return  <div style={{
        height: '100vh',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        flexDirection: 'column'
    }}>
        {/*taking details from the user*/}
        <h1>Solana Token Launchpad</h1>
        <input className='inputText' type='text' placeholder='Name'></input> <br />
        <input className='inputText' type='text' placeholder='Symbol'></input> <br />
        <input className='inputText' type='text' placeholder='Image URL'></input> <br />
        <input className='inputText' type='text' placeholder='Initial Supply'></input> <br />
        <button onClick={createToken} className='btn'>Create a token</button>
    </div>
}