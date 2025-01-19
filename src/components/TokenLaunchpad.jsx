import React, { useState } from "react";
import { Keypair, SystemProgram, Transaction } from "@solana/web3.js";
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { TOKEN_PROGRAM_ID, MINT_SIZE, getOrCreateAssociatedTokenAccount, createMintToInstruction, createInitializeMintInstruction } from "@solana/spl-token";

export function TokenLaunchpad() {
    const { connection } = useConnection();
    const wallet = useWallet();

    const [name, setName] = useState("");
    const [symbol, setSymbol] = useState("");
    const [initialSupply, setInitialSupply] = useState("");
    const [metadataUri, setMetadataUri] = useState(""); // Added state for metadata URL

    async function createToken() {
        try {
            if (!wallet.connected) throw new Error("Please connect your wallet!");

            if (!name || !symbol || !initialSupply || !metadataUri) {  // Check if metadataUri is provided
                throw new Error("All fields are required!");
            }

            const mintKeypair = Keypair.generate();

            // Calculate lamports for rent exemption for mint account
            const lamports = await connection.getMinimumBalanceForRentExemption(MINT_SIZE);

            // Create the mint account
            const transaction = new Transaction().add(
                SystemProgram.createAccount({
                    fromPubkey: wallet.publicKey,
                    newAccountPubkey: mintKeypair.publicKey,
                    space: MINT_SIZE,
                    lamports,
                    programId: TOKEN_PROGRAM_ID
                }),
                createInitializeMintInstruction(
                    mintKeypair.publicKey,
                    9, // Number of decimals (1 token = 1e9 smallest units)
                    wallet.publicKey,
                    wallet.publicKey
                )
            );

            // Set the fee payer and blockhash
            transaction.feePayer = wallet.publicKey;
            transaction.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;

            // Sign the transaction
            transaction.partialSign(mintKeypair);
            await wallet.sendTransaction(transaction, connection);
            console.log(`Token Mint created successfully: ${mintKeypair.publicKey.toBase58()}`);

            // Create Associated Token Account
            const associatedTokenAccount = await getOrCreateAssociatedTokenAccount(
                connection,
                wallet, // Payer for transaction fees
                mintKeypair.publicKey,
                wallet.publicKey // Owner of the tokens
            );
            console.log(`Associated Token Account: ${associatedTokenAccount.address.toBase58()}`);

            // Mint Initial Supply of Tokens
            const mintToTransaction = new Transaction().add(
                createMintToInstruction(
                    mintKeypair.publicKey,           // Mint address
                    associatedTokenAccount.address,  // Associated Token Account
                    wallet.publicKey,                // Mint authority
                    parseInt(initialSupply) * Math.pow(10, 9) // Initial supply with decimals
                )
            );

            await wallet.sendTransaction(mintToTransaction, connection);
            console.log(`Initial supply minted to ${associatedTokenAccount.address.toBase58()}`);

            // Handle the metadata (URI)
            const metadata = {
                name,
                symbol,
                uri: metadataUri,
                mint: mintKeypair.publicKey,
                creator: wallet.publicKey
            };

            console.log("Metadata:", metadata);

            alert("Token created and minted successfully!");
        } catch (error) {
            console.error("Error creating token:", error);
            alert(`Error: ${error.message}`);
        }
    }

    return (
        <div style={{
            height: '100vh',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            flexDirection: 'column'
        }}>
            <h1>Solana Token Launchpad</h1>
            <input
                className="inputText"
                type="text"
                placeholder="Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
            /> <br />
            <input
                className="inputText"
                type="text"
                placeholder="Symbol"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
            /> <br />
            <input
                className="inputText"
                type="number"
                placeholder="Initial Supply"
                value={initialSupply}
                onChange={(e) => setInitialSupply(e.target.value)}
            /> <br />
            <input
                className="inputText"
                type="text"
                placeholder="Metadata URL"
                value={metadataUri}
                onChange={(e) => setMetadataUri(e.target.value)}
            /> <br />
            <button onClick={createToken} className="btn">
                Create Token
            </button>
        </div>
    );
}
