import { DeployFunction } from "hardhat-deploy/types";
import { HardhatRuntimeEnvironment } from "hardhat/types";

const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployer } = await hre.getNamedAccounts();
  const { deploy } = hre.deployments;

  const deployedTerminalNull = await deploy("TerminalNull", {
    from: deployer,
    log: true,
  });

  console.log(`TerminalNull contract: `, deployedTerminalNull.address);
};
export default func;
func.id = "deploy_terminalNull"; // id required to prevent reexecution
func.tags = ["TerminalNull"];

