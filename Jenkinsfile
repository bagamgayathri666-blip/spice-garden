
pipeline {
    agent any

    stages {
        stage('Start') {
            steps {
                echo 'Welcome to Spice Garden CI/CD'
            }
        }

        stage('Checkout') {
            steps {
                checkout scm
                echo 'Source code checkout successful'
            }
        }

        stage('Check Node.js') {
            steps {
                bat 'node --version'
                bat 'npm --version'
            }
        }

        stage('Pipeline Success') {
            steps {
                echo 'Jenkins Pipeline is working successfully!'
            }
        }
    }
}
