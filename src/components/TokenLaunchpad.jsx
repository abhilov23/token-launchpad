import { useState } from "react";
import { Keypair, SystemProgram, Transaction } from "@solana/web3.js";
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { TOKEN_PROGRAM_ID, MINT_SIZE, createMintToInstruction, createInitializeMintInstruction, createAssociatedTokenAccountInstruction, getAssociatedTokenAddress } from "@solana/spl-token";
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import { Metaplex, walletAdapterIdentity, toMetaplexFile } from "@metaplex-foundation/js";

export function TokenLaunchpad() {
    const { connection } = useConnection();
    const wallet = useWallet();

    const [name, setName] = useState("");
    const [symbol, setSymbol] = useState("");
    const [initialSupply, setInitialSupply] = useState("");
    const [imageFile, setImageFile] = useState(null);
    const [loading, setLoading] = useState(false);

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file && file.type.startsWith('image/')) {
            setImageFile(file);
        }
    };

    async function createToken() {
        setLoading(true);
        try {
            // Validate inputs
            if (!wallet.connected || !wallet.publicKey) throw new Error("Please connect your wallet!");
            if (!name || !symbol || !initialSupply || !imageFile) {
                throw new Error("All fields are required!");
            }
            if (!imageFile.type.startsWith('image/')) {
                throw new Error("Uploaded file must be an image!");
            }

            // Generate mint keypair
            const mintKeypair = Keypair.generate();

            // Calculate required lamports for mint account
            const lamports = await connection.getMinimumBalanceForRentExemption(MINT_SIZE);

            // Check SOL balance
            const balance = await connection.getBalance(wallet.publicKey);
            if (balance < lamports) throw new Error("Insufficient SOL for mint creation");

            // 1. Create Mint Account
            const createTx = new Transaction();
            createTx.add(
                SystemProgram.createAccount({
                    fromPubkey: wallet.publicKey,
                    newAccountPubkey: mintKeypair.publicKey,
                    space: MINT_SIZE,
                    lamports,
                    programId: TOKEN_PROGRAM_ID
                }),
                createInitializeMintInstruction(
                    mintKeypair.publicKey,
                    9, // Decimals
                    wallet.publicKey, // Mint authority
                    wallet.publicKey // Freeze authority
                )
            );

            // Set transaction parameters
            const { blockhash: createBlockhash } = await connection.getLatestBlockhash();
            createTx.recentBlockhash = createBlockhash;
            createTx.feePayer = wallet.publicKey;
            createTx.partialSign(mintKeypair);

            // Send and confirm mint creation
            const createTxSig = await wallet.sendTransaction(createTx, connection);
            await connection.confirmTransaction(createTxSig, 'confirmed');

            // 2. Create Associated Token Account (ATA)
            const associatedTokenAddress = await getAssociatedTokenAddress(
                mintKeypair.publicKey, // Mint
                wallet.publicKey // Owner
            );

            // Check if ATA already exists
            const ataInfo = await connection.getAccountInfo(associatedTokenAddress);
            if (!ataInfo) {
                // Create ATA if it doesn't exist
                const createAtaTx = new Transaction().add(
                    createAssociatedTokenAccountInstruction(
                        wallet.publicKey, // Payer
                        associatedTokenAddress, // ATA address
                        wallet.publicKey, // Owner
                        mintKeypair.publicKey // Mint
                    )
                );

                // Set ATA transaction parameters
                const { blockhash: ataBlockhash } = await connection.getLatestBlockhash();
                createAtaTx.recentBlockhash = ataBlockhash;
                createAtaTx.feePayer = wallet.publicKey;

                // Send and confirm ATA creation
                const createAtaSig = await wallet.sendTransaction(createAtaTx, connection);
                await connection.confirmTransaction(createAtaSig, 'confirmed');
            }

            // 3. Mint Initial Supply
            const decimals = 9;
            const supply = Math.round(Number(initialSupply) * 10 ** decimals);
            if (isNaN(supply) || !Number.isInteger(supply)) {
                throw new Error("Invalid initial supply");
            }

            const mintToTx = new Transaction();
            mintToTx.add(
                createMintToInstruction(
                    mintKeypair.publicKey, // Mint
                    associatedTokenAddress, // ATA
                    wallet.publicKey, // Mint authority
                    supply // Amount to mint
                )
            );

            // Set mint transaction parameters
            const { blockhash: mintBlockhash } = await connection.getLatestBlockhash();
            mintToTx.recentBlockhash = mintBlockhash;
            mintToTx.feePayer = wallet.publicKey;

            // Send and confirm mint transaction
            const mintToTxSig = await wallet.sendTransaction(mintToTx, connection);
            await connection.confirmTransaction(mintToTxSig, 'confirmed');

            // 4. Create Metadata
            const metaplex = Metaplex.make(connection).use(walletAdapterIdentity(wallet));

            // Convert File to Buffer
            const arrayBuffer = await imageFile.arrayBuffer();
            const buffer = Buffer.from(arrayBuffer);

            // Create MetaplexFile
            const metaplexImage = toMetaplexFile(buffer, imageFile.name, {
                contentType: imageFile.type,
            });

            // Upload metadata
            const { uri: metadataUri } = await metaplex.nfts().uploadMetadata({
                name,
                symbol,
                image: metaplexImage, // Image is included here
                description: "My custom token",
                properties: {
                    files: [{
                        uri: metaplexImage.uri,
                        type: metaplexImage.contentType
                    }]
                }
            });

            // Create metadata account
            await metaplex.nfts().create({
                uri: metadataUri, // Includes the image
                name,
                symbol,
                sellerFeeBasisPoints: 0,
                creators: [{ address: wallet.publicKey, share: 100 }],
                isMutable: true,
            }, { commitment: 'confirmed' });

            alert("Token created successfully with image!");
        } catch (error) {
            console.error("Error creating token:", error);
            alert(`Error: ${error.message}`);
        } finally {
            setLoading(false);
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
            <h1 className="m-1">Solana Token Launchpad</h1>
            <h2 className="text-xl m-4">Create your own cryptocurrency</h2>
            <WalletMultiButton style={{ backgroundColor: "#9333ea" }} />

            <input
                className="pt-5 pb-5 pl-2.5 w-[400px] mt-4 mb-2"
                type="text"
                placeholder="Token Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
            />
            <input
                className="pt-5 pb-5 pl-2.5 w-[400px] m-2"
                type="text"
                placeholder="Token Symbol"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
            />
            <input
                className="pt-5 pb-5 pl-2.5 w-[400px] m-2"
                type="number"
                placeholder="Initial Supply"
                value={initialSupply}
                onChange={(e) => setInitialSupply(e.target.value)}
            />
            <div className="file-upload mt-4">
                <label>Token Image: </label>
                <input 
                    type="file" 
                    accept="image/*" 
                    onChange={handleFileChange}
                    className="block w-full text-sm text-gray-500
                    file:mr-4 file:py-2 file:px-4
                    file:rounded-full file:border-0
                    file:text-sm file:font-semibold
                    file:bg-purple-50 file:text-purple-700
                    hover:file:bg-purple-100"
                />
            </div>
            <button 
                onClick={createToken} 
                className="bg-purple-600 mt-4 px-8 py-3 rounded-lg text-white font-semibold hover:bg-purple-700 transition-colors"
            >
                Create Token
            </button>
        </div>
    );
}